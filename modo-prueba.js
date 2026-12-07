'use strict';
/* ════════════════════════════════════════════════════════════════
   Modo prueba: se usa solo cuando web/config.js no tiene la URL del
   Apps Script. Simula los servicios de Google (Sheets, Mail, Cache…)
   y corre el MISMO Code.gs del backend dentro del navegador, con los
   datos guardados en localStorage. Sirve para probar todo antes de
   instalar el backend real. No se usa en producción.
   ════════════════════════════════════════════════════════════════ */
(function (global) {
    const KEY = 'bazan-prueba-v3';
    const TZ = 'America/Argentina/Cordoba';
    let estado = null;
    const cargar = () => { try { estado = JSON.parse(localStorage.getItem(KEY)); } catch { estado = null; } };
    const guardar = () => { try { localStorage.setItem(KEY, JSON.stringify(estado)); } catch { /* */ } };

    function partes(fecha) {
        const f = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(fecha);
        const o = {}; f.forEach((p) => o[p.type] = p.value);
        if (o.hour === '24') o.hour = '00';
        return o;
    }
    function Hoja(nombre) { this.nombre = nombre; }
    Hoja.prototype = {
        datos() { return estado.hojas[this.nombre]; },
        getMaxRows() { return Math.max(1000, this.datos().length); },
        getMaxColumns() { return 26; },
        getLastRow() { const d = this.datos(); let n = d.length; while (n > 0 && d[n - 1].every((v) => v === '')) n--; return n; },
        setFrozenRows() { },
        deleteRow(r) { this.datos().splice(r - 1, 1); },
        getRange(r, c, nr = 1, nc = 1) {
            const h = this;
            const rango = {
                setNumberFormat() { return rango; },
                setFontWeight() { return rango; },
                setValues(vals) {
                    const d = h.datos();
                    vals.forEach((fila, i) => { while (d.length < r + i) d.push([]); fila.forEach((v, j) => { d[r - 1 + i][c - 1 + j] = String(v); }); });
                    return rango;
                },
                getDisplayValues() {
                    const d = h.datos(), out = [];
                    for (let i = 0; i < nr; i++) { const fila = []; for (let j = 0; j < nc; j++) fila.push(String((d[r - 1 + i] || [])[c - 1 + j] ?? '')); out.push(fila); }
                    return out;
                },
                clearContent() { const d = h.datos(); for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (d[r - 1 + i]) d[r - 1 + i][c - 1 + j] = ''; return rango; },
            };
            return rango;
        },
    };
    const SS = {
        getSheetByName(n) { return estado.hojas[n] ? new Hoja(n) : null; },
        insertSheet(n) { estado.hojas[n] = []; return new Hoja(n); },
        getSheets() { return Object.keys(estado.hojas).map((n) => new Hoja(n)); },
        deleteSheet(h) { delete estado.hojas[h.nombre]; },
    };
    const G = {
        SpreadsheetApp: { getActiveSpreadsheet: () => SS },
        Utilities: {
            getUuid: () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()),
            formatDate(fecha, tz, fmt) {
                const p = partes(fecha);
                return fmt.replace("'T'", 'T').replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute);
            },
        },
        CacheService: {
            getScriptCache: () => ({
                get(k) { const x = estado.cache[k]; if (!x || x[1] < Date.now()) return null; return x[0]; },
                put(k, v, s) { estado.cache[k] = [String(v), Date.now() + (s || 600) * 1000]; },
                remove(k) { delete estado.cache[k]; },
            }),
        },
        PropertiesService: {
            getScriptProperties: () => ({
                getProperty: (k) => estado.props[k] ?? null,
                setProperty: (k, v) => { estado.props[k] = String(v); },
                deleteProperty: (k) => { delete estado.props[k]; },
                getProperties: () => ({ ...estado.props }),
            }),
        },
        LockService: { getScriptLock: () => ({ waitLock() { }, releaseLock() { } }) },
        MailApp: { sendEmail(o) { estado.mails.unshift({ para: o.to, asunto: o.subject, html: o.htmlBody, hora: new Date().toISOString() }); estado.mails = estado.mails.slice(0, 30); } },
        ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ texto: s, setMimeType() { return this; } }) },
        ScriptApp: { getProjectTriggers: () => [], deleteTrigger() { }, newTrigger: () => { const t = { timeBased: () => t, everyDays: () => t, atHour: () => t, inTimezone: () => t, create: () => t }; return t; } },
        Logger: { log: (m) => console.info('[backend]', m) },
    };

    let backend = null;
    function iniciar(codigo) {
        // Corre Code.gs con los servicios simulados como variables globales del script.
        const nombres = Object.keys(G);
        const fabrica = new Function(...nombres, codigo + '\nreturn { doPost, setup, agregar, leerTabla, actualizar, config_, guardarConfig, guardarServicios };');
        backend = fabrica(...nombres.map((n) => G[n]));
        cargar();
        if (!estado || estado.v !== 1) {
            estado = { v: 1, hojas: {}, cache: {}, props: { ADMIN_PASSWORD: 'prueba123' }, mails: [] };
            backend.setup();
            datosDeEjemplo();
            guardar();
        }
    }

    function datosDeEjemplo() {
        const b = backend;
        const servs = b.leerTabla('Servicios');
        const hoy = G.Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
        const sumar = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
        const nombres = ['Juan Pérez', 'Tomás Ruiz', 'Mateo Sosa', 'Franco Díaz', 'Bruno Vera', 'Lautaro Paz', 'Nicolás Ibarra', 'Agustín Molina', 'Ramiro Luna', 'Facundo Torres', 'Joaquín Castro', 'Ignacio Funes', 'Valentín Rossi', 'Thiago Medina', 'Gonzalo Ponce', 'Matías Acosta', 'Ezequiel Ortiz', 'Julián Herrera'];
        const clientes = nombres.map((n, i) => ({ id: 'c' + i, nombre: n, email: n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(' ', '.') + '@mail.com', tel: '351 ' + (5100000 + i * 7919), club: i % 5 !== 4, alta: sumar(hoy, -90 + i), notas: '' }));
        clientes.forEach((c) => b.agregar('Clientes', c));
        let semilla = 7;
        const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
        const cfg = b.config_(), horarios = cfg.horarios;
        const premios = cfg.club.premios.slice().sort((x, y) => x.visita - y.visita), L = Math.max(...premios.map((x) => x.visita));
        const vinos = {};
        const ahora = G.Utilities.formatDate(new Date(), TZ, 'HH:mm');
        const mins = (h) => +h.slice(0, 2) * 60 + +h.slice(3, 5);
        const hh = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
        let n = 0;
        for (let k = -75; k <= 6; k++) {
            const dia = sumar(hoy, k), dow = new Date(dia + 'T12:00:00Z').getUTCDay();
            const franjas = horarios[dow] || [];
            if (!franjas.length) continue;
            let libreDesde = franjas[0][0];
            const fin = franjas[franjas.length - 1][1];
            const ocup = k > 0 ? .35 : .7;
            while (libreDesde + 20 <= fin) {
                const s = servs[azar() < .6 ? 0 : azar() < .7 ? 1 : 2];
                if (libreDesde + s.minutos > fin) break;
                if (azar() < ocup) {
                    const hora = hh(libreDesde), pasado = dia < hoy || (dia === hoy && libreDesde + s.minutos <= mins(ahora));
                    const cli = clientes[Math.floor(azar() * clientes.length)];
                    let estadoT = 'reservado', medio = '', monto = '', premioT = false;
                    if (pasado) {
                        const x = azar();
                        estadoT = x < .07 ? 'cancelado' : x < .12 ? 'novino' : 'vino';
                        if (estadoT === 'vino') {
                            medio = azar() < .5 ? 'efectivo' : azar() < .8 ? 'transferencia' : 'mp';
                            monto = (medio === 'efectivo' && s.precioEfectivo) || s.precio;
                            const n = (vinos[cli.id] || 0) % L + 1, pr = cli.club ? premios.find((x) => x.visita === n) : null;
                            if (pr) { monto = pr.tipo === 'gratis' ? 0 : Math.round(monto * (1 - pr.pct / 100)); premioT = true; }
                            vinos[cli.id] = (vinos[cli.id] || 0) + 1;
                        }
                    } else if (azar() < .5) estadoT = 'confirmado';
                    const creadoH = [9, 10, 12, 14, 19, 20, 21, 22, 23][Math.floor(azar() * 9)];
                    b.agregar('Turnos', { id: 't' + (n++), cliente: cli.id, serv: s.id, dia, hora, estado: estadoT, premio: premioT, medio, monto, creado: sumar(dia, -1 - Math.floor(azar() * 4)) + 'T' + hh(creadoH * 60 + Math.floor(azar() * 60)), token: 'tok' + n, nota: '' });
                    libreDesde += s.minutos;
                } else libreDesde += 30;
            }
        }
        // Planes mensuales de ejemplo: los cortes de esos clientes dentro del período pasan a pagarse con el plan.
        const turnos = b.leerTabla('Turnos');
        [0, 4, 8].forEach((ci) => {
            [-40, -10].forEach((k, j) => {
                const a = { id: 'a' + ci + j, cliente: clientes[ci].id, dia: sumar(hoy, k), vence: sumar(hoy, k + 29), cortes: 4, monto: 40000, medio: j ? 'transferencia' : 'efectivo' };
                b.agregar('Abonos', a);
                turnos.filter((t) => t.cliente === a.cliente && t.estado === 'vino' && t.dia >= a.dia && t.dia <= a.vence && servs.find((x) => x.id === t.serv)?.enPlan).slice(0, 4)
                    .forEach((t) => { t.medio = 'abono'; t.monto = 0; t.premio = false; t.abono = a.id; b.actualizar('Turnos', t); });
            });
        });
        [['Alquiler', 280000, 'mensual'], ['Luz', 45000, 'mensual'], ['Internet', 22000, 'mensual'], ['Limpieza', 8000, 'semanal']].forEach(([nombre, monto, frec], i) =>
            b.agregar('GastosFijos', { id: 'f' + i, nombre, monto, frec, ajustes: '{}' }));
        for (let k = -70; k < 0; k += 7) b.agregar('GastosVar', { id: 'v' + k, dia: sumar(hoy, k), concepto: ['Navajas descartables', 'Toallas descartables', 'Productos de limpieza'][(-k) % 3], monto: 9000 + ((-k) % 5) * 1000 });
            }

    global.ModoPrueba = {
        activo: true,
        async iniciar() {
            if (backend) return;
            const codigo = await fetch('modo-prueba-backend.gs.txt', { cache: 'no-store' }).then((r) => r.text()).catch(() => null);
            if (!codigo) throw new Error('No se pudo cargar el backend de prueba.');
            iniciar(codigo);
        },
        iniciarCon(codigo) { iniciar(codigo); },
        async post(cuerpo) {
            await new Promise((r) => setTimeout(r, 120));
            const res = backend.doPost({ postData: { contents: cuerpo } });
            guardar();
            return JSON.parse(res.texto);
        },
        mails: () => (estado ? estado.mails : []),
        reiniciar() { localStorage.removeItem(KEY); estado = null; backend = null; },
    };
})(window);
