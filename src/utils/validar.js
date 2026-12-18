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

    return {
        nombre,
        precio: redondear2(precio),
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

module.exports = { leerId, leerProducto, leerActivo, leerPaginacion };

