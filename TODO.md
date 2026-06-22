# TODO — qc-enhanced-v4: informes por tipo (Recepción/Frío/Contramuestra)

- [ ] 1) Confirmar dónde insertar contenedores en el modal (Tab “Información”) para los formularios dinámicos.
- [ ] 2) Implementar en `qc-enhanced-v4.html` builders: `buildFormRecepcion()`, `buildFormFrio()`, `buildFormContramuestra()` (con IDs `rec_*`, `frio_*`, `cm_*` como v5).
- [ ] 3) Modificar `showFormModal()` para: render dinámico por `tipoInsp` y mostrar/ocultar los formularios.
- [ ] 4) Modificar carga/edición: al editar un record, cargar inputs `rec_/frio_/cm_` correspondientes.
- [ ] 5) Modificar `saveRecord()` para guardar campos `rec_/frio_/cm_` según `tipoInsp`.
- [ ] 6) Implementar `renderInformeRecepcion()`, `renderInformeFrio()`, `renderInformeContramuestra()` (copiados/ajustados desde v5).
- [ ] 7) Actualizar `renderInforme()` para reemplazar el placeholder y llamar al render correcto.
- [ ] 8) Probar rápidamente: crear/editar/impimir para cada tipo (recepción, frío, contramuestra) y asegurar que no hay JS errors.

