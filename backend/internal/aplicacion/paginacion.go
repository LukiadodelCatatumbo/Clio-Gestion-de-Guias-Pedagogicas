package aplicacion

// acotarPaginacion normaliza la paginación que llega del cliente: página
// mínima 1, límite por defecto cuando no llega o no es válido y tope máximo
// por solicitud (las constantes las fija cada caso de uso).
func acotarPaginacion(page, limit, limitePorDefecto, limiteMaximo int) (int, int) {
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = limitePorDefecto
	}
	if limit > limiteMaximo {
		limit = limiteMaximo
	}
	return page, limit
}

// totalPaginasDe calcula el techo de total/limit sin desborde; sin registros
// no hay páginas.
func totalPaginasDe(total, limit int) int {
	if total <= 0 {
		return 0
	}
	return (total-1)/limit + 1
}
