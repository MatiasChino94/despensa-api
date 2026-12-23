function redondear2(valor){
    return Math.round(valor * 100) / 100
}

function redondear3(valor){
    return Math.round(valor * 1000) / 1000
}

function redondear9(valor){
    return Math.round(valor * 1_000_000_000) / 1_000_000_000
}

module.exports = { redondear2, redondear3, redondear9 }