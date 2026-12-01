import React, { createContext, Dispatch, SetStateAction } from 'react';

export const defaultColumns = [
  { key: 'patientID', label: 'Patient ID', visible: true, width: 85 },
  { key: 'patientName', label: 'Patient Name', visible: true, width: 150 },
  { key: 'patientAgeSex', label: 'Age/Sex', visible: true, width: 70 },
  { key: 'patientStatus', label: 'Status', visible: true, width: 65 },
  { key: 'modality', label: 'Modality', visible: true, width: 75 },
  { key: 'procedureName', label: 'Procedure Name', visible: true, width: 180 },
  { key: 'procedurePacsLink', label: 'PACS Link', visible: true, width: 44 },
  { key: 'procedureDate', label: 'Date', visible: true, width: 100 },
  { key: 'procedureTime', label: 'Time', visible: true, width: 75 },
  { key: 'doneBy', label: 'Done By', visible: true, width: 160 },
  { key: 'refPhysician', label: 'Referring Physician', visible: true, width: 150 },
  { key: 'diagnosis', label: 'Diagnosis', visible: true, width: 170 },
  { key: 'procedureNotes', label: 'Procedure Notes', visible: true, width: 180 },
  { key: 'followUp', label: 'Follow-up', visible: true, width: 150 },
  { key: 'notes', label: 'Notes', visible: true, width: 140 },
  { key: 'procedureCost', label: 'Cost', visible: true, width: 85 },
];

export const ColumnContext = createContext<{
  columns: any[];
  setColumns: Dispatch<SetStateAction<any[]>>;
}>({ columns: defaultColumns, setColumns: () => {} }); 