alter table alma.wf_node add file_number text;

comment on column alma.wf_node.file_number is 'Optionale Aktennummer fuer Dokument-Knoten';
