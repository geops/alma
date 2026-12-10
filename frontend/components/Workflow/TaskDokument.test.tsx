import { useState } from "react";

import TaskDokument from "@/components/Workflow/TaskDokument";
import { Permission } from "@/lib/graphql";

import type { TaskProps } from "@/components/Workflow/Task";
import type { UpdateDokumentMutationVariables } from "@/lib/graphql";

const mountOptions = {
  router: {},
  translations: {
    fields: {
      Task: {
        fileNumber: "Aktennummer",
        upload: {
          error: { generic: "Upload fehlgeschlagen" },
          replace: "Ersetzen",
          selectFile: "Datei auswählen",
        },
        url: "URL",
      },
    },
    TaskStatus: {
      ABGESCHLOSSEN: "geschlossen",
      OFFEN: "offen",
      RUHEND: "ruhend",
    },
    workflow: { create: { DOKUMENT: "Neues Dokument" } },
  },
};

const task = {
  deletable: false,
  dokument: "",
  events: [],
  faelligkeitsStatus: "UEBERFAELLIG" as const,
  fileNumber: null,
  folgeschritte: { availableOptions: [], problems: [] },
  oeffentlich: false,
  readOnly: false,
  sachbearbeitung: [],
  sonstigeBeteiligte: [],
  startDatum: "2025-01-01",
  status: "OFFEN" as const,
  taskId: "1",
  title: "Neues Dokument",
  triggers: [],
  type: "DOKUMENT" as const,
  url: "https://example.com/document.pdf",
  vflz: { beteiligte: [], latestVflzId: "1" },
};

describe("TaskDokument", () => {
  beforeEach(() => {
    cy.intercept<{ query: string }>("POST", "/graphql").as("graphql");
    cy.stubCurrentUser({ permissions: [Permission.EditProcess] });
    cy.intercept<{ query: string }>("POST", "/graphql", (req) => {
      if (req.body.query.includes("query useSetting")) {
        req.reply({ data: { instanceSettings: [] } });
      }
    });
  });

  it("hides status fields by default and sends their stored values", () => {
    cy.intercept<{ query: string }>("POST", "/graphql", (req) => {
      if (req.body.query.includes("mutation updateDokument")) {
        req.alias = "saveDocument";
        req.reply({ data: { task: { __typename: "Dokument", events: [] } } });
      }
    });
    cy.mount(<TaskDokument mutateTask={cy.stub()} task={task} />, mountOptions);
    cy.get("input[name=startDatum]").should("exist");
    cy.get("input[name=faelligkeitsDatum]").should("not.exist");
    cy.get("input[name=endDatum]").should("not.exist");
    cy.get("button[name=status]").should("not.exist");
    cy.get('[data-test="Workflow-taskTitle"] textarea').type(" updated");
    cy.get('[data-test="Workflow-taskForm"]').submit();
    cy.wait<{ variables: UpdateDokumentMutationVariables }>(
      "@saveDocument",
    ).then(({ request }) => {
      expect(request.body.variables.data).to.include({
        endDatum: null,
        faelligkeitsDatum: null,
        status: "OFFEN",
      });
    });
  });

  describe("hidden end date", () => {
    const taskWithEndDatum = {
      ...task,
      endDatum: "2025-01-10",
      status: "ABGESCHLOSSEN" as const,
    };

    beforeEach(() => {
      cy.intercept<{ query: string }>("POST", "/graphql", (req) => {
        if (req.body.query.includes("mutation updateDokument")) {
          req.alias = "saveDocument";
          req.reply({
            data: { task: { __typename: "Dokument", events: [] } },
          });
        }
      });
    });

    it("follows a start date set later than the end date", () => {
      cy.mount(
        <TaskDokument mutateTask={cy.stub()} task={taskWithEndDatum} />,
        mountOptions,
      );
      cy.get("input[name=endDatum]").should("not.exist");
      cy.get("input[name=startDatum]").clear().type("15.01.2025").blur();
      cy.get('[data-test="Workflow-taskForm"]').submit();
      cy.wait<{ variables: UpdateDokumentMutationVariables }>(
        "@saveDocument",
      ).then(({ request }) => {
        expect(request.body.variables.data).to.include({
          endDatum: "2025-01-15",
          startDatum: "2025-01-15",
        });
      });
    });

    it("is kept if the start date is not later", () => {
      cy.mount(
        <TaskDokument mutateTask={cy.stub()} task={taskWithEndDatum} />,
        mountOptions,
      );
      cy.get("input[name=startDatum]").clear().type("05.01.2025").blur();
      cy.get('[data-test="Workflow-taskForm"]').submit();
      cy.wait<{ variables: UpdateDokumentMutationVariables }>(
        "@saveDocument",
      ).then(({ request }) => {
        expect(request.body.variables.data).to.include({
          endDatum: "2025-01-10",
          startDatum: "2025-01-05",
        });
      });
    });
  });

  it("saves document dates and status with the shared status field behavior", () => {
    cy.intercept<{ query: string }>("POST", "/graphql", (req) => {
      if (req.body.query.includes("query useSetting")) {
        req.reply({
          data: {
            instanceSettings: [
              { key: "ui.fields.Dokument.statusFields.hidden", value: false },
            ],
          },
        });
      } else if (req.body.query.includes("mutation updateDokument")) {
        req.alias = "saveDocument";
        req.reply({ data: { task: { __typename: "Dokument", events: [] } } });
      }
    });
    cy.mount(<TaskDokument mutateTask={cy.stub()} task={task} />, mountOptions);
    cy.get("input[name=faelligkeitsDatum]").type("28.03.2025");
    cy.get("input[name=endDatum]").type("20.03.2025").blur();
    cy.get("button[name=status]").should("contain", "geschlossen");
    cy.get('[data-test="Workflow-taskForm"]').submit();
    cy.wait("@saveDocument")
      .its("request.body.variables.data")
      .should("include", {
        endDatum: "2025-03-20",
        faelligkeitsDatum: "2025-03-28",
        status: "ABGESCHLOSSEN",
      });
  });

  it("displays url as link when valid", () => {
    const mockTaskProps: TaskProps = {
      mutateTask: cy.stub(),
      task,
    };
    cy.mount(<TaskDokument {...mockTaskProps} />, mountOptions);
    cy.get('[data-test="Workflow-taskTitle"] textarea').should(
      "have.value",
      "Neues Dokument",
    );
    cy.get('[data-test="urlAnchor"]').should("exist");
    cy.get('[data-test="urlAnchor"]').should(
      "have.attr",
      "href",
      "https://example.com/document.pdf",
    );
  });

  it("allows editing url when edit button is clicked", () => {
    const mockTaskProps: TaskProps = {
      mutateTask: cy.stub(),
      task,
    };
    cy.mount(<TaskDokument {...mockTaskProps} />, mountOptions);
    cy.get('[data-test="urlAnchor"]').should("exist");
    cy.get('[data-test="urlEditBtn"]').click();
    cy.get('[data-test="urlInput"]').should("be.focused");
    cy.get('[data-test="urlInput"]').should(
      "have.value",
      "https://example.com/document.pdf",
    );
  });

  it("exits edit mode on blur", () => {
    const mockTaskProps: TaskProps = {
      mutateTask: cy.stub(),
      task,
    };
    cy.mount(<TaskDokument {...mockTaskProps} />, mountOptions);
    cy.get('[data-test="urlEditBtn"]').click();
    cy.get('[data-test="urlInput"]').should("be.focused");
    cy.get('[data-test="urlInput"]').blur();
    cy.get('[data-test="urlAnchor"]').should("exist");
  });

  it("handles successful upload", () => {
    cy.intercept("POST", "/api/documents", {
      body: "document_ref",
      statusCode: 200,
    }).as("mockDocumentUpload");
    cy.intercept("GET", "/api/documents/document_ref", {
      body: { file_size: 12, file_type: "text/plain", title: "test-file.txt" },
      statusCode: 200,
    }).as("documentMetadata");

    const mockTaskProps: TaskProps = {
      mutateTask: cy.stub(),
      task,
    };
    cy.mount(<TaskDokument {...mockTaskProps} />, mountOptions);
    cy.get('[data-test="Workflow-taskTitle"] textarea').should(
      "have.value",
      "Neues Dokument",
    );
    cy.get('[data-test="urlAnchor"]').should("exist");
    cy.get("label[for=file-upload]").contains("Datei auswählen");
    const file = new File(["file content"], "test-file.txt", {
      type: "text/plain",
    });
    cy.get('input[type="file"]').selectFile(
      {
        contents: file,
        fileName: "test-file.txt",
      },
      { force: true },
    );
    cy.get("label[for=file-upload]").contains("Ersetzen");
    cy.get('[data-test="Workflow-taskTitle"] textarea').should(
      "have.value",
      "test-file",
    );
  });

  it("handles failed Upload", () => {
    cy.intercept("POST", "/api/documents", {
      statusCode: 500,
    }).as("failedDocumentUpload");
    const mockTaskProps: TaskProps = {
      mutateTask: cy.stub(),
      task,
    };
    cy.mount(<TaskDokument {...mockTaskProps} />, mountOptions);
    cy.get('[data-test="urlAnchor"]').should("exist");
    cy.get("label[for=file-upload]").contains("Datei auswählen");
    const file = new File(["file content"], "test-file.txt", {
      type: "text/plain",
    });
    cy.get('input[type="file"]').selectFile(
      {
        contents: file,
        fileName: "test-file.txt",
      },
      { force: true },
    );
    cy.get("label[for=file-upload]").contains("Datei auswählen");
    cy.get("div[data-test=uploadError]").contains("Upload fehlgeschlagen");
  });

  it("clears document state when switching to a task without a document", () => {
    cy.intercept("GET", "/api/documents/document_ref", {
      body: {
        file_size: 1024,
        file_type: "text/plain",
        title: "existing-file.txt",
      },
      statusCode: 200,
    }).as("documentMetadata");

    function Wrapper() {
      const [currentTask, setCurrentTask] = useState({
        ...task,
        dokument: "document_ref",
      });

      return (
        <>
          <button
            onClick={() => {
              setCurrentTask({
                ...task,
                dokument: "",
                taskId: "2",
                title: "Leeres Dokument",
                url: "",
              });
            }}
            type="button"
          >
            Switch task
          </button>
          <TaskDokument mutateTask={cy.stub()} task={currentTask} />
        </>
      );
    }

    cy.mount(<Wrapper />, mountOptions);
    cy.wait("@documentMetadata");
    cy.contains("existing-file.txt").should("exist");

    cy.contains("Switch task").click();

    cy.contains("existing-file.txt").should("not.exist");
    cy.get("label[for=file-upload]").contains("Datei auswählen");
    cy.get('[data-test="urlInput"]').should("have.value", "");
  });
});
