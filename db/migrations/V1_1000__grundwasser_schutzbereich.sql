alter table alma.gwas
    add column h_gwas_schutzbereich integer default 700,
    add column c_gwas_schutzbereich character varying(8);

comment on column alma.gwas.h_gwas_schutzbereich is 'Codeliste Schutzbereich/Schutzzone Grundwasser';
comment on column alma.gwas.c_gwas_schutzbereich is 'Schutzbereich/Schutzzone des Grundwassers, unabhaengig vom Standort';
