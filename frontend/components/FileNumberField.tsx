import { captureException } from "@sentry/nextjs";
import { gql } from "graphql-request";
import { useEffect, useState } from "react";
import { useWatch } from "react-hook-form";

import client from "@/lib/client";

import { useValidatedData } from "./Form";
import Input from "./Input";

import type { ValidateFileNumberQuery } from "@/lib/graphql";

const queryValidateFileNumber = gql`
  query validateFileNumber($data: ValidateFileNumberInput!) {
    validateFileNumber(data: $data) {
      fileNumber
    }
  }
`;

function useFileNumberValidation(taskId: string, fileNumber?: null | number) {
  const { setValidatedData } = useValidatedData();
  const value = useWatch<{ fileNumber?: null | number | string }>({
    name: "fileNumber",
  });
  const [validFileNumber, setValidFileNumber] = useState<null | number>(null);
  const isEmpty = value === null || value === undefined || value === "";

  useEffect(() => {
    let ignore = false;
    // eslint-disable-next-line @eslint-react/set-state-in-effect -- Clear the previous result before starting validation.
    setValidFileNumber(null);

    void client
      .request<ValidateFileNumberQuery>(queryValidateFileNumber, {
        data: { taskId },
      })
      .then(({ validateFileNumber }) => {
        if (!ignore) {
          setValidFileNumber(validateFileNumber.fileNumber ?? null);
        }
      })
      .catch((error: unknown) => {
        if (!ignore) {
          captureException(error);
        }
      });

    return () => {
      ignore = true;
    };
  }, [fileNumber, taskId]);

  useEffect(() => {
    // not validated if validation is disabled or as long as the field is empty
    setValidatedData(
      validFileNumber !== null && !isEmpty
        ? { fileNumber: [validFileNumber] }
        : {},
    );
  }, [isEmpty, setValidatedData, validFileNumber]);
}

export default function FileNumberField({
  fileNumber,
  taskId,
}: {
  fileNumber?: null | number;
  taskId: string;
}) {
  useFileNumberValidation(taskId, fileNumber);

  return <Input name="fileNumber" type="integer" />;
}
