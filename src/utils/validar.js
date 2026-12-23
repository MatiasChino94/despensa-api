const { redondear2 } = require('./dinero')

function leerId(valor) {
    const id = Number(valor)
    return Number.isInteger(id) && id > 0 ? id : null
}

function leerOpcional(valor, maximo, nombreCampo) {
    if (valor === undefined || valor === null || valor === '') {
        return { valor: null }
    }
    if (typeof valor !== 'string') {
        return { error: `${nombreCampo} debe ser texto` }
    }

    const texto = valor.trim()

    if (!texto) {
        return { valor: null }
    }

    if (texto.length > maximo) {
        return { error: `${nombreCampo} debe tener como maximo ${maximo} caracteres` }
    }

    return { valor: texto }
}

function leerProducto(body) {
    const datos = body || {}

    const nombre = typeof datos.nombre === 'string' ? datos.nombre.trim() : ''
    if (!nombre) {
        return { error: 'el nombre es obligatorio' }
    }
    if (nombre.length > 120) {
        return { error: 'el nombre debe tener como maximo 120 caracteres' }
    }

    const precio = typeof datos.precio === 'number' ? datos.precio : NaN;
    if (!Number.isFinite(precio) || precio < 0) {
        return { error: 'El precio debe ser un número mayor o igual a 0' };
    }

    const codigo = leerOpcional(datos.codigo_barras, 60, 'El código de barras');
    if (codigo.error) return codigo;

    const categoria = leerOpcional(datos.categoria, 60, 'La categoría');
    if (categoria.error) return categoria;

    // Si no viene, el servicio conserva la unidad actual al editar o usa 'unidad' al crear.
    let unidad_venta;
    const unidadCruda = datos.unidad_venta;
    if (unidadCruda !== undefined && unidadCruda !== null && unidadCruda !== '') {
        if (!['unidad', 'kg'].includes(unidadCruda)) {
            return { error: "La unidad de venta debe ser 'unidad' o 'kg'" };
        }
        unidad_venta = unidadCruda;
    }

    return {
        nombre,
        precio: redondear2(precio),
        unidad_venta,
        codigo_barras: codigo.valor,
        categoria: categoria.valor,
    };
}

function leerActivo(body) {
    const datos = body || {};
    if (typeof datos.activo !== 'boolean') {
        return { error: 'activo debe ser true o false' };
    }
    return { activo: datos.activo };
}

function leerPaginacion(query = {}, limiteDefault = 50, limiteMaximo = 100) {
    const pagina = Number(query.pagina ?? 1);
    const limiteCrudo = Number(query.limite ?? limiteDefault);

    if (!Number.isInteger(pagina) || pagina < 1) {
        return { error: 'pagina debe ser un entero mayor o igual a 1' };
    }
    if (!Number.isInteger(limiteCrudo) || limiteCrudo < 1) {
        return { error: 'limite debe ser un entero mayor o igual a 1' };
    }

    const limite = Math.min(limiteCrudo, limiteMaximo);
    return { pagina, limite, offset: (pagina - 1) * limite };
}

function hoyLocal() {
    const fecha = new Date()
    const mes = String(fecha.getMonth() + 1).padStart(2, '0')
    const dia = String(fecha.getDate()).padStart(2, '0')

    return `${fecha.getFullYear()}-${mes}-${dia}`
}

function esFechaValida(texto) {
    if (typeof texto !== 'string' || texto.length !== 10) return false

    const partes = texto.split('-').map(Number)

    if (partes.length !== 3 || partes.some((n) => !Number.isInteger(n))) return false

    const [anio, mes, dia] = partes
    const fecha = new Date(anio, mes - 1, dia)

    return (
        fecha.getFullYear() === anio &&
        fecha.getMonth() === mes - 1 &&
        fecha.getDate() === dia
    );
}

function leerRangoFechas(query = {}) {
    const desde = query.desde ?? hoyLocal();
    const hasta = query.hasta ?? desde;

    if (!esFechaValida(desde)) {
        return { error: 'La fecha desde es inválida (formato YYYY-MM-DD)' };
    }
    if (!esFechaValida(hasta)) {
        return { error: 'La fecha hasta es inválida (formato YYYY-MM-DD)' };
    }
    if (desde > hasta) {
        return { error: 'La fecha desde no puede ser mayor que la fecha hasta' };
    }
    return { desde, hasta };
}

function leerLimite(query = {}, limiteDefault = 10, limiteMaximo = 50) {
    const limiteCrudo = Number(query.limite ?? limiteDefault)
    if (!Number.isInteger(limiteCrudo) || limiteCrudo < 1) {
        return { error: 'limite debe ser un entero mayor o igual a 1' }
    }
    return { limite: Math.min(limiteCrudo, limiteMaximo) }
}





module.exports = { leerId, leerProducto, leerActivo, leerPaginacion, leerRangoFechas, leerLimite };

