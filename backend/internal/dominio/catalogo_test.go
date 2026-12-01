package dominio

import "testing"

func TestCatalogosYPermisosSeEntreganComoCopias(t *testing.T) {
	temas := CatalogoTemas()
	temas["Análisis y Desarrollo de Software (ADSO)"][0] = "alterado"
	temas["nuevo"] = []string{"tema"}
	if !TemaValido("Análisis y Desarrollo de Software (ADSO)", "Fundamentos de Programación") {
		t.Fatal("modificar la copia del catálogo no debe alterar la validación del dominio")
	}

	programas := OrdenProgramas()
	programas[0] = "alterado"
	if OrdenProgramas()[0] == "alterado" {
		t.Fatal("modificar la copia del orden no debe alterar el dominio")
	}

	permisos := PermisosDe(RolInstructor)
	permisos[AccionEliminar] = true
	permisos[AccionCrear] = false
	if !TienePermiso(RolInstructor, AccionCrear) || TienePermiso(RolInstructor, AccionEliminar) {
		t.Fatal("modificar la copia de permisos no debe alterar la matriz del dominio")
	}

	estados := DefinicionEstados()
	delete(estados, EstadoBorrador)
	if _, existe := DefinicionEstados()[EstadoBorrador]; !existe {
		t.Fatal("modificar la copia de estados no debe alterar el dominio")
	}
}
