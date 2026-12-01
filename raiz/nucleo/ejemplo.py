"""Documento de ejemplo con el que abre Raíz y con el que corren las pruebas."""


def ejemplo():
    return {
        "id": "doc", "tipo": "documento", "props": {"nombre": "ventas"}, "hijos": [
            {"id": "t1", "tipo": "titulo", "props": {"texto": "Reporte de ventas de diciembre"}},
            {"id": "p1", "tipo": "parrafo", "props": {"texto": "Las ventas de termos grabados subieron con la temporada navideña."}},
            {"id": "tb1", "tipo": "tabla", "props": {"titulo": "Ventas por semana", "filas": [
                ["Producto", "Semana 1", "Semana 2"],
                ["Termo 500 ml", 12, 18],
                ["Termo 1 L", 7, 11],
                ["Taza", 5, 9],
            ]}},
            {"id": "p2", "tipo": "parrafo", "props": {"texto": "Siguiente paso: preparar el pedido de enero."}},
            {"id": "tablero", "tipo": "tablero", "props": {"titulo": "Pendientes"}, "hijos": [
                {"id": "c1", "tipo": "columna", "props": {"titulo": "Por hacer"}, "hijos": [{"id": "k1", "tipo": "tarjeta", "props": {"texto": "Grabar 10 termos"}}]},
                {"id": "c2", "tipo": "columna", "props": {"titulo": "En curso"}, "hijos": [{"id": "k2", "tipo": "tarjeta", "props": {"texto": "Fotos para el catálogo"}}]},
                {"id": "c3", "tipo": "columna", "props": {"titulo": "Hecho"}, "hijos": [{"id": "k3", "tipo": "tarjeta", "props": {"texto": "Cotizar material"}}]},
            ]},
        ],
    }
