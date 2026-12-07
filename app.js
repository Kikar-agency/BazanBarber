'use strict';
/* ════════════════════════════════════════════════════════════════
   Sistema de turnos · Bazán Barber (hecho por Kikar)
   Página pública (reservas, cuenta del cliente, club) y panel de
   gestión en /#panel (agenda, clientes, caja, métricas, club, ajustes).
   Los datos viven en Google Sheets a través de Apps Script (ver README).
   ════════════════════════════════════════════════════════════════ */

const PRUEBA = !window.API_URL;
const K_TOKEN = 'bazan-panel', K_CLI = 'bazan-cliente';
const MEDIOS = { efectivo: 'Efectivo', transferencia: 'Transferencia', mp: 'Mercado Pago' };
const MEDIO_TXT = { ...MEDIOS, abono: 'Plan' };
const ESTADOS = { reservado: 'Reservado', confirmado: 'Confirmado', vino: 'Vino', novino: 'No vino', cancelado: 'Cancelado' };
const FRECS = { diaria: 'Diario', semanal: 'Semanal', quincenal: 'Quincenal', mensual: 'Mensual' };
const OPC_FIJOS = ['Alquiler', 'Luz', 'Agua', 'Gas', 'Internet', 'Limpieza', 'Suscripción', 'Seguro', 'Contador', 'Expensas'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DIAS_C = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/* ───────── Utilidades ───────── */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n < 0 ? '−$' : '$') + Math.round(Math.abs(+n || 0)).toLocaleString('es-AR');
const pct = (n) => (Math.round(n * 1000) / 10).toLocaleString('es-AR') + '%';
const pad = (n) => String(n).padStart(2, '0');
const fecha = (s) => new Date(s + 'T12:00:00');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const sumar = (s, n) => { const d = fecha(s); d.setDate(d.getDate() + n); return ymd(d); };
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const ahoraHHMM = () => { const a = new Date(); return hhmm(a.getHours() * 60 + a.getMinutes()); };
const hoyLocal = () => ymd(new Date());
let HOY = hoyLocal();
const diasMes = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7), 0).getDate();
const diaLargo = (s) => fecha(s).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
const diaCorto = (s) => s === HOY ? 'Hoy' : s === sumar(HOY, 1) ? 'Mañana' : s === sumar(HOY, -1) ? 'Ayer' : fecha(s).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
const iniciales = (n) => String(n || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const nombre1 = (n) => String(n || '').split(' ')[0];
const normal = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const telWa = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.startsWith('54') ? d : '549' + d; };

const IC = {
    cal: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16', users: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M21 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', brush: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',
    plus: 'M12 5v14 M5 12h14', back: 'M15 18l-6-6 6-6', next: 'M9 18l6-6-6-6', x: 'M6 6l12 12 M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7',
    gift: 'M3 9h18v4H3z M5 13h14v8H5z M12 9v12 M12 9c-2-4-6-4-6-1.5S9 9 12 9c3 0 6 0 6-1.5S14 5 12 9', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 7v5l3 2',
    pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
    wa: 'M3.5 20.5l1.3-4.4A8.5 8.5 0 1 1 8 19.3z M9 8.5c0 3.6 2.9 6.5 6.5 6.5l1-1.6-2-1-1 1c-1.2-.5-2.4-1.7-2.9-2.9l1-1-1-2z',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14 M20 20l-4-4', cash: 'M3 6h18v12H3z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M6 9v.01 M18 15v.01',
    chart: 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2', user: 'M20 21a8 8 0 0 0-16 0 M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10', bank: 'M3 10h18 M5 10v8 M9.5 10v8 M14.5 10v8 M19 10v8 M3 21h18 M12 3l9 5H3z',
    lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4', ban: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M5.6 5.6l12.8 12.8', ig: 'M4 4h16v16H4z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 7v.01',
    out: 'M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10', up: 'M12 19V5 M5 12l7-7 7 7', down: 'M12 5v14 M19 12l-7 7-7-7', trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

/* ───────── API ───────── */
const token = () => { try { return localStorage.getItem(K_TOKEN) || ''; } catch { return ''; } };
const setToken = (t) => { try { t ? localStorage.setItem(K_TOKEN, t) : localStorage.removeItem(K_TOKEN); } catch { /* */ } };
async function api(accion, datos = {}, privado = false) {
    const cuerpo = JSON.stringify({ accion, datos, token: privado ? token() : undefined });
    let r;
    try {
        if (PRUEBA) { await ModoPrueba.iniciar(); r = await ModoPrueba.post(cuerpo); }
        else r = await fetch(window.API_URL, { method: 'POST', body: cuerpo, redirect: 'follow' }).then((x) => x.json());
    } catch (e) { throw new Error('No hay conexión. Probá de nuevo.'); }
    if (!r.ok) {
        if (r.sesion === false) { setToken(''); A = null; render(); }
        throw new Error(r.error || 'Algo falló. Probá de nuevo.');
    }
    return r;
}
async function conCarga(boton, fn) {
    if (boton) { boton.disabled = true; boton.dataset.txt = boton.innerHTML; boton.innerHTML = '<span class="spin chico"></span>'; }
    try { return await fn(); }
    catch (e) { toast(e.message); throw e; }
    finally { if (boton && boton.isConnected) { boton.disabled = false; boton.innerHTML = boton.dataset.txt; } }
}

/* ───────── Estado ───────── */
let P = null;   // datos públicos
let A = null;   // datos del panel
const ui = {
    modo: location.hash === '#panel' ? 'panel' : 'cliente', vista: 'agenda', dia: HOY, q: '',
    caja: { per: 'dia', ref: HOY, ver: 'neto' }, met: 30, flujo: null, cuenta: null,
};
const negocio = () => (A ? A.config.negocio : P?.negocio) || { nombre: 'Barbería' };
const color = () => negocio().color || '#1A1A1A';

/* ═════════ Disponibilidad (lado cliente; el backend vuelve a validar) ═════════ */
function franjas(dia, H) { return (H || {})[fecha(dia).getDay()] || []; }
function libres(dia, minutos, D = P, ignorar) {
    const out = [], paso = +D.paso || 30;
    const fr = franjas(dia, D.horarios || D.config?.horarios);
    if (!fr.length) return out;
    const minimo = dia === HOY ? mins(ahoraHHMM()) + (+(D.anticipacionMin ?? D.config?.anticipacionMin) || 0) : -1;
    const ocupados = D.ocupados || [];
    const bloqueos = (D.bloqueos || []).filter((b) => b.dia === dia);
    for (const [ini, fin] of fr) {
        for (let m = ini; m + minutos <= fin; m += paso) {
            if (m < minimo) continue;
            const f = m + minutos;
            if (bloqueos.some((b) => !b.desde || (m < mins(b.hasta || '23:59') && f > mins(b.desde)))) continue;
            if (ocupados.some((o) => (ignorar == null || o.id !== ignorar) && o.dia === dia && m < mins(o.hora) + o.min && f > mins(o.hora))) continue;
            out.push(hhmm(m));
        }
    }
    return out;
}
function diasDisponibles() {
    const out = []; let d = HOY;
    for (let i = 0; i <= (+P.diasMax || 30); i++) { if (franjas(d, P.horarios).length) out.push(d); d = sumar(d, 1); }
    return out;
}
function textoHorarios(H) {
    const grupos = [];
    for (const d of [1, 2, 3, 4, 5, 6, 0]) {
        const t = (H[d] || []).map(([a, b]) => `${hhmm(a)} a ${hhmm(b)}`).join(' y ');
        const g = grupos[grupos.length - 1];
        if (g && g.t === t) g.dias.push(d); else grupos.push({ t, dias: [d] });
    }
    return grupos.filter((g) => g.t).map((g) => `${DIAS_C[g.dias[0]]}${g.dias.length > 1 ? ' a ' + DIAS_C[g.dias[g.dias.length - 1]] : ''} ${g.t}`).join(' · ');
}
const premiosDe = (cl) => (cl.premios || []).filter((p) => +p.visita > 0).slice().sort((a, b) => a.visita - b.visita);
const largoTarjeta = (cl) => Math.max(1, ...premiosDe(cl).map((p) => +p.visita));
const descPremio = (p) => p.tipo === 'gratis' ? 'gratis' : `${p.pct}% off`;
const textoClub = (cl) => premiosDe(cl).map((p) => `${p.visita}° corte ${descPremio(p)}`).join(' y ');
function msgClub(k, cl, tercera) {
    if (k.premioProx) return tercera ? `Su próximo corte (${k.proxima}°) es <b>${descPremio(k.premioProx)}</b>.` : `¡Tu próximo corte es <b>${descPremio(k.premioProx)}</b>!`;
    if (k.sig) return `${tercera ? 'Lleva' : 'Llevás'} <b>${k.sellos} de ${k.L}</b>. El ${k.sig.visita}° corte es ${descPremio(k.sig)}.`;
    return `${tercera ? 'Lleva' : 'Llevás'} <b>${k.sellos} de ${k.L}</b>.`;
}

/* ═════════ RENDER ═════════ */
function render() {
    document.documentElement.style.setProperty('--marca', color());
    document.title = ui.modo === 'panel' ? `Panel · ${negocio().nombre}` : `${negocio().nombre} · Turnos online`;
    const app = $('#app');
    if (ui.modo === 'panel') app.innerHTML = (A ? vistaPanel() : vistaLogin()) + avisoPrueba();
    else app.innerHTML = (P ? vistaCliente() : '<div class="cargando"><span class="spin grande"></span></div>') + avisoPrueba();
    enlazar();
}
const avisoPrueba = () => PRUEBA ? `<div class="prueba">Modo prueba · los datos quedan en este navegador${ui.modo === 'panel' && !A ? ' · clave: <b>prueba123</b>' : ''}</div>` : '';
function logo(grande) {
    const n = negocio();
    return window.LOGO ? `<span class="mk mk-img ${grande ? 'mk-l' : ''}"><img src="${esc(window.LOGO)}" alt="" width="56" height="56"></span>` : `<span class="mk ${grande ? 'mk-l' : ''}">${esc(iniciales(n.nombre))}</span>`;
}
function sellosHtml(llenos, cl) {
    const L = largoTarjeta(cl), P = premiosDe(cl);
    return `<div class="sellos">${Array.from({ length: L }, (_, i) => { const p = P.find((x) => +x.visita === i + 1); return `<span class="sello ${i < llenos ? 'on' : ''} ${p ? 'premio' : ''}" title="${p ? (i + 1) + '° corte ' + descPremio(p) : ''}">${i < llenos ? ic('check') : p ? (p.tipo === 'gratis' ? ic('gift') : p.pct + '%') : i + 1}</span>`; }).join('')}</div>`;
}

/* ═════════ PÁGINA PÚBLICA ═════════ */
function vistaCliente() {
    const n = P.negocio, sv = P.servicios, cl = P.club;
    const proximo = (() => { for (const d of diasDisponibles().slice(0, 8)) { const l = sv[0] ? libres(d, sv[0].minutos) : []; if (l.length) return `${diaCorto(d)} ${l[0]}`; } return ''; })();
    return `<div class="pub">
    <header class="pub-top">
        <div class="marca">${logo()}<div><b>${esc(n.nombre)}</b><small>${esc(n.bajada || '')}</small></div></div>
        <button class="btn btn-g btn-s" data-cuenta>${ic('user')}<span>Mis turnos</span></button>
    </header>
    <section class="pub-hero">
        ${n.direccion ? `<p class="eyebrow">${ic('pin')}${esc(n.direccion)}</p>` : ''}
        <h1>${esc(n.hero || '').replace('\n', '<br>')}</h1>
        <p class="lead">${esc(n.desc || '')}</p>
        <button class="btn btn-l" data-reservar>Reservar turno ${ic('next')}</button>
        ${proximo ? `<div class="hero-proximo"><span class="punto"></span>Próximo turno libre: <b>${proximo}</b></div>` : ''}
    </section>
    <section class="pub-sec">
        <div class="sec-h"><h2>Servicios</h2></div>
        <ul class="servs">${sv.map((s) => `<li><button data-reservar="${esc(s.id)}">
            <span class="sv-txt"><b>${esc(s.nombre)}</b>${s.desc ? `<small>${esc(s.desc)}</small>` : ''}<em>${ic('clock')}${s.minutos} min</em></span>
            <span class="sv-p"><strong>${s.precio ? money(s.precio) : 'Consultar'}</strong>${s.precioEfectivo && s.precioEfectivo !== s.precio ? `<small>Efectivo ${money(s.precioEfectivo)}</small>` : ''}${s.enPlan && P.plan?.on ? `<small>Entra en el ${esc(P.plan.nombre.toLowerCase())}</small>` : ''}<i>${ic('next')}</i></span></button></li>`).join('')}</ul>
    </section>
    ${P.plan?.on ? `<section class="pub-sec"><div class="plan-card"><div><p class="eyebrow">${esc(P.plan.nombre)}</p>
        <h2>${P.plan.cortes} cortes por ${money(P.plan.precio)}</h2>
        <p>Venís una vez por semana y cada corte te sale ${money(P.plan.precio / P.plan.cortes)}. Se paga en el local al empezar el mes${P.servicios.some((x) => x.enPlan) ? ` e incluye: ${esc(P.servicios.filter((x) => x.enPlan).map((x) => x.nombre.toLowerCase()).join(', '))}` : ''}.</p></div>
        ${n.wa ? `<a class="btn" href="https://wa.me/${esc(telWa(n.wa))}?text=${encodeURIComponent('Hola! Quiero info del ' + P.plan.nombre.toLowerCase())}" target="_blank" rel="noopener">${ic('wa')}Consultar</a>` : ''}</div></section>` : ''}
    ${cl.on ? `<section class="pub-sec club-pub">
        <div class="club-card muestra"><div class="cc-top">${logo()}<span>Club ${esc(n.nombre)}</span></div>
            <p class="cc-big">${premiosDe(cl).map((p, i) => `${i ? '<br>' : ''}${p.visita}° corte <b>${descPremio(p)}</b>`).join('')}</p>${sellosHtml(2, cl)}</div>
        <div class="club-txt"><h2>Sumá sellos con cada visita.</h2>
            <p>Cada corte suma un sello: ${esc(textoClub(cl))}, y la tarjeta vuelve a empezar. El descuento se aplica solo cuando venís. Entrá con tu email para ver tu tarjeta.</p>
            <button class="btn" data-cuenta>${ic('user')}Ver mi tarjeta</button></div>
    </section>` : ''}
    <section class="pub-sec ubic">
        <div><h2>Dónde estoy</h2><p>${esc(n.direccion || '')}${n.ciudad ? '<br>' + esc(n.ciudad) : ''}</p>
            <div class="ubic-btns">
                ${n.direccion ? `<a class="btn btn-s" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(n.direccion + ', ' + (n.ciudad || ''))}" target="_blank" rel="noopener">${ic('pin')}Cómo llegar</a>` : ''}
                ${n.wa ? `<a class="btn btn-s btn-g" href="https://wa.me/${esc(telWa(n.wa))}" target="_blank" rel="noopener">${ic('wa')}WhatsApp</a>` : ''}
                ${n.instagram ? `<a class="btn btn-s btn-g" href="https://www.instagram.com/${esc(n.instagram.replace('@', ''))}/" target="_blank" rel="noopener">${ic('ig')}Instagram</a>` : ''}
            </div></div>
        <ul class="horario">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<li><span>${DIAS[d]}</span><b>${(P.horarios[d] || []).map(([a, b]) => `${hhmm(a)} a ${hhmm(b)}`).join(' y ') || 'Cerrado'}</b></li>`).join('')}</ul>
    </section>
    <footer class="pub-foot"><span>${esc(n.nombre)}</span><a href="https://www.kikar.com.ar/turnos" target="_blank" rel="noopener">Sistema de turnos hecho por <b>Kikar</b></a></footer>
    <div class="pub-sticky"><button class="btn btn-l" data-reservar>Reservar turno</button></div>
    </div>`;
}

/* ───────── Reserva ───────── */
function abrirReserva(servId) {
    const guardado = (() => { try { return JSON.parse(localStorage.getItem(K_CLI)) || {}; } catch { return {}; } })();
    const sv = servId ? P.servicios.find((s) => s.id === servId) : null;
    let dia = null;
    if (sv) dia = diasDisponibles().find((d) => libres(d, sv.minutos).length) || diasDisponibles()[0];
    ui.flujo = { paso: sv ? 1 : 0, serv: sv?.id || null, dia, hora: null, nombre: guardado.nombre || '', email: guardado.email || '', tel: guardado.tel || '', unirse: true, res: null };
    pintarReserva();
}
function pintarReserva() {
    const f = ui.flujo, sv = P.servicios.find((s) => s.id === f.serv), PASOS = ['Servicio', 'Día y hora', 'Tus datos'];
    let cuerpo = '';
    if (f.paso === 0) {
        cuerpo = `<ul class="opciones">${P.servicios.map((s) => `<li><button data-f-serv="${esc(s.id)}" class="${f.serv === s.id ? 'sel' : ''}"><span><b>${esc(s.nombre)}</b><small>${s.minutos} min${s.precioEfectivo && s.precioEfectivo !== s.precio ? ` · efectivo ${money(s.precioEfectivo)}` : ''}</small></span><strong>${s.precio ? money(s.precio) : ''}</strong></button></li>`).join('')}</ul>`;
    } else if (f.paso === 1) {
        const dias = diasDisponibles();
        if (!f.dia) f.dia = dias.find((d) => libres(d, sv.minutos).length) || dias[0];
        const ls = libres(f.dia, sv.minutos);
        const grupos = [['Mañana', (h) => mins(h) < 13 * 60], ['Tarde', (h) => mins(h) >= 13 * 60]];
        cuerpo = `<div class="dias" role="listbox" aria-label="Elegí el día">${dias.map((x) => `<button data-f-dia="${x}" class="${x === f.dia ? 'sel' : ''} ${libres(x, sv.minutos).length ? '' : 'lleno'}"><small>${fecha(x).toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '')}</small><b>${fecha(x).getDate()}</b></button>`).join('')}</div>
            <p class="dia-tit">${f.dia ? diaLargo(f.dia) : ''}</p>
            ${ls.length ? grupos.map(([g, fn]) => { const xs = ls.filter(fn); return xs.length ? `<p class="grupo">${g}</p><div class="slots">${xs.map((h) => `<button data-f-hora="${h}" class="${f.hora === h ? 'sel' : ''}">${h}</button>`).join('')}</div>` : ''; }).join('')
            : '<p class="vacio">No quedan horarios este día. Probá con otro.</p>'}`;
    } else if (f.paso === 2) {
        cuerpo = `<div class="resumen">${resumen(sv, f.dia, f.hora)}</div>
        <form id="f-datos" class="campos" novalidate>
            <label>Nombre y apellido<input name="nombre" required autocomplete="name" value="${esc(f.nombre)}" placeholder="Ej: Juan Pérez"></label>
            <label>Email<input name="email" type="email" required autocomplete="email" value="${esc(f.email)}" placeholder="Te llega la confirmación"></label>
            <label>WhatsApp <em>opcional</em><input name="tel" type="tel" autocomplete="tel" value="${esc(f.tel)}" placeholder="351 000 0000"></label>
            ${P.club.on ? `<label class="check club-box">${ic('star')}<span><input type="checkbox" name="unirse" ${f.unirse ? 'checked' : ''}> <b>Sumarme al club</b><small>${esc(textoClub(P.club))}.</small></span></label>` : ''}
            <p class="err" id="f-err" role="alert"></p>
        </form>`;
    } else {
        const r = f.res, k = r.club;
        cuerpo = `<div class="listo"><span class="listo-ok">${ic('check')}</span><h3>¡Listo, ${esc(nombre1(r.cliente.nombre))}!</h3>
            <p>Te mandamos la confirmación a <b>${esc(r.cliente.email)}</b>. Si no podés venir, cancelalo desde el email o desde "Mis turnos".</p>
            <div class="resumen">${resumen(sv, r.turno.dia, r.turno.hora, r.turno.premio)}</div>
            ${k.socio ? `<div class="club-card"><div class="cc-top">${logo()}<span>Tu tarjeta</span></div>${sellosHtml(k.sellos, P.club)}
                <p class="cc-msg">${k.premioProx ? `Este corte es tu ${k.proxima}°: <b>${descPremio(k.premioProx)}</b>. Se aplica cuando venís.` : `Cuando vengas, sumás el sello <b>${k.proxima} de ${k.L}</b>.`}</p></div>` : ''}
            <button class="btn btn-l btn-g" data-cerrar>Cerrar</button></div>`;
    }
    const listo = f.paso === 3;
    hoja(`<div class="hoja-h">${f.paso > 0 && !listo ? `<button class="ib" data-f-atras aria-label="Volver">${ic('back')}</button>` : '<span></span>'}
        <div class="hoja-t"><b id="sheet-title">${listo ? 'Turno reservado' : PASOS[f.paso]}</b>${!listo ? `<span class="prog">${PASOS.map((_, i) => `<i class="${i <= f.paso ? 'on' : ''}"></i>`).join('')}</span>` : ''}</div>
        <button class="ib" data-cerrar aria-label="Cerrar">${ic('x')}</button></div>
        <div class="hoja-c">${cuerpo}</div>
        ${f.paso === 1 || f.paso === 2 ? `<div class="hoja-p"><button class="btn btn-l" data-f-seguir ${f.paso === 1 && !f.hora ? 'disabled' : ''}>${f.paso === 2 ? 'Confirmar turno' : 'Continuar'}</button></div>` : ''}`, 'reserva');
    const sh = $('#sheet');
    $$('[data-f-serv]', sh).forEach((b) => b.onclick = () => { f.serv = b.dataset.fServ; f.hora = null; f.dia = null; f.paso = 1; pintarReserva(); });
    $$('[data-f-dia]', sh).forEach((b) => b.onclick = () => { f.dia = b.dataset.fDia; f.hora = null; pintarReserva(); });
    $$('[data-f-hora]', sh).forEach((b) => b.onclick = () => { f.hora = b.dataset.fHora; $$('[data-f-hora]', sh).forEach((x) => x.classList.toggle('sel', x === b)); $('[data-f-seguir]', sh).disabled = false; });
    $('[data-f-atras]', sh)?.addEventListener('click', () => { leerDatos(); f.paso--; pintarReserva(); });
    $('[data-f-seguir]', sh)?.addEventListener('click', async (e) => {
        if (f.paso === 1) { f.paso = 2; pintarReserva(); return; }
        leerDatos();
        const err = $('#f-err');
        if (f.nombre.length < 2) { err.textContent = 'Poné tu nombre.'; return; }
        if (!/^\S+@\S+\.\S+$/.test(f.email)) { err.textContent = 'Revisá el email.'; return; }
        try {
            const r = await conCarga(e.currentTarget, () => api('reservar', { serv: f.serv, dia: f.dia, hora: f.hora, nombre: f.nombre, email: f.email, tel: f.tel, unirse: f.unirse }));
            try { localStorage.setItem(K_CLI, JSON.stringify({ nombre: f.nombre, email: f.email, tel: f.tel })); } catch { /* */ }
            f.res = r; f.paso = 3; pintarReserva();
            P.ocupados.push({ dia: f.dia, hora: f.hora, min: sv.minutos });
        } catch (x) {
            err.textContent = x.message;
            if (/ocup|disponible/.test(x.message)) { cargarPublico().then(() => { f.paso = 1; f.hora = null; pintarReserva(); }); }
        }
    });
    if (f.paso === 1) $('.dias .sel', sh)?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function leerDatos() {
    const fm = $('#f-datos'); if (!fm) return;
    const d = new FormData(fm), f = ui.flujo;
    f.nombre = (d.get('nombre') || '').trim(); f.email = (d.get('email') || '').trim(); f.tel = (d.get('tel') || '').trim();
    if (fm.querySelector('[name=unirse]')) f.unirse = d.has('unirse');
}
function resumen(sv, dia, hora, premio) {
    return `<div><small>Servicio</small><b>${esc(sv?.nombre || '')}</b></div><div><small>Precio</small><b>${premio ? 'Con premio del club' : sv?.precio ? money(sv.precio) : '—'}</b></div>
        <div><small>Día</small><b>${dia ? diaCorto(dia) : '—'}</b></div><div><small>Hora</small><b>${hora || '—'}</b></div>`;
}

/* ───────── Mis turnos (email + código) ───────── */
function abrirCuenta() {
    const st = ui.cuenta || (ui.cuenta = { fase: 'email', email: (() => { try { return JSON.parse(localStorage.getItem(K_CLI))?.email || ''; } catch { return ''; } })(), datos: null });
    let cuerpo;
    if (st.datos) {
        const d = st.datos, k = d.club;
        cuerpo = `<div class="t-cli"><span class="av av-l">${iniciales(d.cliente.nombre)}</span><div><b>${esc(d.cliente.nombre)}</b><small>${esc(d.cliente.email)} · ${d.visitas} visita${d.visitas === 1 ? '' : 's'}</small></div></div>
            <p class="grupo">Próximos turnos</p>
            <ul class="hist">${d.proximos.map((t) => `<li><span>${diaCorto(t.dia)} ${t.hora}</span><b>${esc(t.servicio)}${t.premio ? '<small> · premio</small>' : ''}</b><button class="link" data-cancelar="${esc(t.token)}">Cancelar</button></li>`).join('') || '<li class="vacio">No tenés turnos reservados.</li>'}</ul>
            ${k.socio ? `<div class="club-card"><div class="cc-top">${logo()}<span>Tu tarjeta</span></div>${sellosHtml(k.sellos, P.club)}
                <p class="cc-msg">${msgClub(k, P.club)}</p></div>` : ''}
            <button class="btn btn-l" data-reservar-h>Reservar turno</button>
            <p class="mini" style="text-align:center"><button class="link" data-salir-cli>Salir</button></p>`;
    } else if (st.fase === 'email') {
        cuerpo = `<p class="lead-s">Entrás con tu email, sin contraseña. Te mandamos un código de 6 números.</p>
            <form class="campos" data-c-email><label>Email<input name="email" type="email" required autocomplete="email" value="${esc(st.email)}" placeholder="tu@email.com"></label>
            <p class="err" id="c-err" role="alert"></p><button class="btn btn-l">Enviarme el código</button></form>`;
    } else {
        const ultimo = PRUEBA ? ModoPrueba.mails().find((m) => /código/.test(m.asunto)) : null;
        cuerpo = `<p class="lead-s">Te mandamos un código a <b>${esc(st.email)}</b>. Vence en 10 minutos. Revisá también spam.</p>
            <form class="campos" data-c-cod><label>Código<input name="cod" inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="codigo" placeholder="••••••" required></label>
            <p class="err" id="c-err" role="alert"></p><button class="btn btn-l">Entrar</button></form>
            ${ultimo ? `<div class="aviso">${ic('lock')}<span>Modo prueba: ${esc(ultimo.asunto)}</span></div>` : ''}
            <p class="mini"><button class="link" data-c-otro>Usar otro email</button></p>`;
    }
    hoja(`<div class="hoja-h"><span></span><div class="hoja-t"><b id="sheet-title">Mis turnos</b></div><button class="ib" data-cerrar aria-label="Cerrar">${ic('x')}</button></div><div class="hoja-c">${cuerpo}</div>`, 'cuenta');
    const sh = $('#sheet');
    $('[data-c-email]', sh)?.addEventListener('submit', async (e) => {
        e.preventDefault(); st.email = new FormData(e.target).get('email').trim();
        try { await conCarga($('button', e.target), () => api('codigo', { email: st.email })); st.fase = 'codigo'; abrirCuenta(); } catch (x) { $('#c-err').textContent = x.message; }
    });
    $('[data-c-cod]', sh)?.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            st.datos = await conCarga($('button', e.target), () => api('cuenta', { email: st.email, codigo: new FormData(e.target).get('cod') }));
            st.sesion = st.datos.sesion; abrirCuenta();
        } catch (x) { $('#c-err').textContent = x.message; }
    });
    $('[data-c-otro]', sh)?.addEventListener('click', () => { st.fase = 'email'; abrirCuenta(); });
    $('[data-salir-cli]', sh)?.addEventListener('click', () => { ui.cuenta = null; cerrarHoja(); });
    $('[data-reservar-h]', sh)?.addEventListener('click', () => abrirReserva());
    $$('[data-cancelar]', sh).forEach((b) => b.onclick = async () => {
        if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = '¿Seguro? Tocá de nuevo'; return; }
        try {
            await conCarga(b, () => api('cancelar', { token: b.dataset.cancelar }));
            st.datos = await api('cuenta', { email: st.email, sesion: st.sesion });
            toast('Turno cancelado.'); abrirCuenta(); cargarPublico();
        } catch { /* toast ya mostrado */ }
    });
}
function abrirCancelarLink(tk) {
    hoja(`<div class="hoja-h"><span></span><div class="hoja-t"><b id="sheet-title">Cancelar turno</b></div><button class="ib" data-cerrar aria-label="Cerrar">${ic('x')}</button></div>
    <div class="hoja-c"><p class="lead-s">¿Querés cancelar tu turno? El horario queda libre para otra persona.</p>
    <button class="btn btn-l" data-si>Sí, cancelar</button><p class="mini" style="text-align:center"><button class="link" data-cerrar>No, lo mantengo</button></p></div>`, 'cancelar');
    $$('#sheet [data-cerrar]').forEach((b) => b.onclick = cerrarHoja);
    $('#sheet [data-si]').onclick = async (e) => {
        try {
            const r = await conCarga(e.currentTarget, () => api('cancelar', { token: tk }));
            history.replaceState(null, '', location.pathname);
            $('#sheet .hoja-c').innerHTML = `<div class="listo"><span class="listo-ok">${ic('check')}</span><h3>Turno cancelado</h3><p>Se canceló tu turno del ${diaLargo(r.turno.dia)} a las ${r.turno.hora}.</p><button class="btn btn-l" data-otra>Reservar otro</button></div>`;
            $('#sheet [data-otra]').onclick = () => abrirReserva();
            cargarPublico();
        } catch { /* toast */ }
    };
}

/* ═════════ PANEL ═════════ */
function vistaLogin() {
    return `<div class="login"><form class="panel campos" data-login>
        <div class="marca">${logo()}<div><b>${esc(negocio().nombre)}</b><small>Panel de gestión</small></div></div>
        <label>Clave<input name="clave" type="password" autocomplete="current-password" required autofocus></label>
        <p class="err" id="l-err" role="alert"></p>
        <button class="btn btn-l">Entrar</button>
        <a class="mini" href="./">Volver a la página</a>
    </form></div>`;
}
const VISTAS = [['agenda', 'cal', 'Agenda'], ['clientes', 'users', 'Clientes'], ['caja', 'cash', 'Caja'], ['metricas', 'chart', 'Métricas'], ['club', 'gift', 'Club'], ['ajustes', 'brush', 'Ajustes']];
function vistaPanel() {
    const vs = { agenda: vAgenda, clientes: vClientes, caja: vCaja, metricas: vMetricas, club: vClub, ajustes: vAjustes };
    return `<div class="adm">
    <aside class="side">
        <div class="marca">${logo()}<div><b>${esc(negocio().nombre)}</b><small>Panel de gestión</small></div></div>
        <nav class="nav">${VISTAS.map(([k, i, t]) => `<button data-vista="${k}" class="${ui.vista === k ? 'on' : ''}">${ic(i)}<span>${t}</span></button>`).join('')}</nav>
        <div class="side-pie"><a class="link" href="./" target="_blank" rel="noopener">Ver mi página</a><button class="link" data-recargar>Actualizar datos</button></div>
    </aside>
    <main class="adm-main">${vs[ui.vista]()}</main>
    </div>`;
}

/* Índices del panel */
let IDX = null;
const sucio = () => { IDX = null; };
function idx() {
    if (IDX) return IDX;
    const dia = new Map(), cli = new Map(), cs = new Map(), ss = new Map();
    for (const t of A.turnos) {
        if (!dia.has(t.dia)) dia.set(t.dia, []); dia.get(t.dia).push(t);
        if (!cli.has(t.cliente)) cli.set(t.cliente, []); cli.get(t.cliente).push(t);
    }
    A.clientes.forEach((c) => cs.set(c.id, c));
    A.servicios.forEach((s) => ss.set(s.id, s));
    return (IDX = { dia, cli, cs, ss });
}
const delDia = (d) => idx().dia.get(d) || [];
const deCli = (id) => idx().cli.get(id) || [];
const cliente = (id) => idx().cs.get(id) || { nombre: 'Cliente', email: '' };
const servicio = (id) => idx().ss.get(id) || { nombre: 'Servicio', minutos: 30, precio: 0 };
const activo = (t) => t.estado !== 'cancelado' && t.estado !== 'novino';
const precioBase = (t, medio) => { const s = servicio(t.serv); return (medio === 'efectivo' && s.precioEfectivo) || s.precio || 0; };
// Plan activo de un cliente en un día: pagado antes, sin vencer y con cortes disponibles.
function planActivo(idc, dia = HOY) {
    const ab = (A.abonos || []).filter((a) => a.cliente === idc && a.dia <= dia && a.vence >= dia).sort((a, b) => a.dia.localeCompare(b.dia));
    for (const a of ab) { const usados = A.turnos.filter((t) => t.abono === a.id && t.estado === 'vino').length; if (usados < a.cortes) return { a, usados, quedan: a.cortes - usados }; }
    return null;
}
function planDe(idc) {
    const ab = (A.abonos || []).filter((a) => a.cliente === idc).sort((a, b) => b.dia.localeCompare(a.dia))[0];
    if (!ab) return null;
    const usados = A.turnos.filter((t) => t.abono === ab.id && t.estado === 'vino').length;
    return { a: ab, usados, quedan: ab.cortes - usados, vigente: ab.vence >= HOY && usados < ab.cortes };
}
// Premio del club que le corresponde a este turno: depende de cuántos cortes tuvo antes.
function premioDe(t) {
    if (!A.config.club.on || !cliente(t.cliente).club) return null;
    const cl = A.config.club, L = largoTarjeta(cl);
    const antes = deCli(t.cliente).filter((x) => x.id !== t.id && x.estado === 'vino' && x.medio !== 'abono' && (x.dia + x.hora) < (t.dia + t.hora)).length;
    const n = antes % L + 1;
    const p = premiosDe(cl).find((x) => +x.visita === n);
    return p ? { ...p, n } : null;
}
const precioFinal = (t, medio) => { const p = premioDe(t), base = precioBase(t, medio); return p ? Math.round(base * (p.tipo === 'gratis' ? 0 : 1 - p.pct / 100)) : base; };
function club(idc) {
    const c = cliente(idc), cl = A.config.club, P = premiosDe(cl), L = largoTarjeta(cl);
    const vinos = deCli(idc).filter((t) => t.estado === 'vino' && t.medio !== 'abono').length, sellos = vinos % L, proxima = sellos + 1;
    return { socio: !!c.club && cl.on, L, vinos, sellos, proxima, premioProx: P.find((p) => +p.visita === proxima) || null, sig: P.find((p) => +p.visita >= proxima) || null };
}
function ocupadosPanel() { return A.turnos.filter(activo).map((t) => ({ id: t.id, dia: t.dia, hora: t.hora, min: servicio(t.serv).minutos })); }
function datosDisp() { return { horarios: A.config.horarios, paso: A.config.paso, anticipacionMin: 0, ocupados: ocupadosPanel(), bloqueos: A.bloqueos }; }

async function cargarPanel() {
    A = (await api('panel', {}, true));
    HOY = A.hoy || hoyLocal(); sucio();
}
async function cargarPublico() {
    P = await api('publico');
    HOY = P.hoy || hoyLocal();
    if (ui.modo === 'cliente') render();
}

function vAgenda() {
    const d = ui.dia, ts = delDia(d).slice().sort((a, b) => a.hora.localeCompare(b.hora));
    const vis = ts.filter((t) => t.estado !== 'cancelado');
    const cobrados = ts.filter((t) => t.estado === 'vino');
    const porMedio = (m) => cobrados.filter((t) => t.medio === m).reduce((s, t) => s + (+t.monto || 0), 0);
    const bloq = A.bloqueos.filter((b) => b.dia === d);
    const libresHoy = libres(d, Math.min(...A.servicios.filter((s) => s.activo).map((s) => s.minutos), 30), datosDisp());
    const fr = franjas(d, A.config.horarios);
    return `<header class="adm-h"><div><p class="eyebrow">${diaLargo(d)}</p><h1>Agenda</h1></div>
        <div class="dia-nav"><button class="ib" data-dia="-1" aria-label="Día anterior">${ic('back')}</button><button class="chip ${d === HOY ? 'on' : ''}" data-dia="0">Hoy</button><button class="ib" data-dia="1" aria-label="Día siguiente">${ic('next')}</button>
        <input type="date" class="fecha-in" data-fecha value="${d}" aria-label="Elegir fecha">
        <button class="btn btn-s" data-nuevo>${ic('plus')}<span>Turno</span></button></div></header>
    <div class="kpis">
        <div><small>Turnos</small><b>${vis.length}</b><span>${vis.filter((t) => t.estado === 'confirmado').length} confirmados</span></div>
        <div><small>Vinieron</small><b>${cobrados.length}</b><span>${ts.filter((t) => t.estado === 'novino').length} no vinieron</span></div>
        <div><small>Cobrado</small><b>${money(cobrados.reduce((s, t) => s + (+t.monto || 0), 0))}</b><span>Efvo ${money(porMedio('efectivo'))} · Transf ${money(porMedio('transferencia'))}</span></div>
        <div><small>Horarios libres</small><b>${libresHoy.length}</b><span>${fr.length ? fr.map(([a, b]) => hhmm(a) + ' a ' + hhmm(b)).join(' y ') : 'Día cerrado'}</span></div>
    </div>
    ${bloq.map((b) => `<div class="aviso bloq">${ic('ban')}<span><b>Bloqueado ${b.desde ? `de ${b.desde} a ${b.hasta}` : 'todo el día'}</b>${b.motivo ? ' · ' + esc(b.motivo) : ''}</span><button class="link" data-borrar-bloq="${esc(b.id)}">Quitar</button></div>`).join('')}
    <ul class="lista">${vis.map(filaTurno).join('') || `<li class="vacio">${fr.length ? 'No hay turnos para este día.' : 'Este día no atendés.'}</li>`}</ul>
    ${ts.some((t) => t.estado === 'cancelado') ? `<details class="cancelados"><summary>${ts.filter((t) => t.estado === 'cancelado').length} cancelado(s)</summary><ul class="lista">${ts.filter((t) => t.estado === 'cancelado').map(filaTurno).join('')}</ul></details>` : ''}
    <div class="acciones-dia"><button class="btn btn-g btn-s" data-bloquear>${ic('ban')}Bloquear horario o día</button></div>`;
}
function filaTurno(t) {
    const s = servicio(t.serv), c = cliente(t.cliente);
    return `<li><button class="fila e-${t.estado}" data-turno="${esc(t.id)}">
        <time>${t.hora}<small>${s.minutos}′</small></time>
        <span class="fila-txt"><b>${esc(c.nombre)}</b><small>${esc(s.nombre)}${t.nota ? ' · ' + esc(t.nota) : ''}</small></span>
        <span class="fila-der">${t.premio ? `<i class="pill p-premio">${ic('gift')}Premio</i>` : ''}<i class="pill p-${t.estado}">${t.estado === 'vino' && t.medio ? (t.medio === 'abono' ? 'Plan' : MEDIOS[t.medio] + ' ' + money(t.monto)) : ESTADOS[t.estado]}</i></span></button></li>`;
}

function abrirTurno(id) {
    const t = A.turnos.find((x) => x.id === id); if (!t) return;
    const c = cliente(t.cliente), s = servicio(t.serv), k = club(t.cliente);
    const cobrar = t.estado !== 'vino' && t.estado !== 'cancelado';
    const plan = A.config.plan?.on ? planActivo(t.cliente, t.dia) : null;
    const ed = { serv: t.serv, dia: t.dia, hora: t.hora, nota: t.nota || '' };
    const pintar = () => {
        const ls = libres(ed.dia, servicio(ed.serv).minutos, { ...datosDisp(), ocupados: ocupadosPanel().filter((o) => o.id !== t.id) });
        hoja(`<div class="hoja-h"><span></span><div class="hoja-t"><b id="sheet-title">Turno</b></div><button class="ib" data-cerrar aria-label="Cerrar">${ic('x')}</button></div>
        <div class="hoja-c">
            <div class="t-cli"><span class="av av-l">${iniciales(c.nombre)}</span><div><b>${esc(c.nombre)}</b><small>${esc(c.email || 'Sin email')}${c.tel ? ' · ' + esc(c.tel) : ''}</small></div>
            ${c.tel ? `<a class="ib wa" href="https://wa.me/${telWa(c.tel)}" target="_blank" rel="noopener" aria-label="WhatsApp">${ic('wa')}</a>` : ''}</div>
            <div class="resumen">${resumen(s, t.dia, t.hora, t.premio)}</div>
            ${A.config.club.on ? (() => { const pr = premioDe(t); return `<div class="club-box ${pr && t.estado !== 'vino' ? 'con-premio' : ''}">${ic(pr ? 'gift' : 'star')}<div><b>${!k.socio ? 'Club' : pr ? `Es su ${pr.n}° corte: ${descPremio(pr)}` : `Club · ${k.sellos}/${k.L} sellos`}</b><small>${!k.socio ? 'No está en el club.' : pr ? 'El descuento ya está aplicado en los precios de abajo.' : t.estado === 'vino' ? 'Este corte ya sumó su sello.' : `Si viene, suma el sello ${k.proxima} de ${k.L}.`}</small></div></div>`; })() : ''}

            ${cobrar ? `<p class="grupo">Vino · ¿cómo pagó?</p>
                ${plan && s.enPlan ? `<button class="cobro plan" data-cobrar-plan>${ic('cal')}<span><b>Usa su ${esc(A.config.plan.nombre.toLowerCase())}</b><small>Le ${plan.quedan === 1 ? 'queda' : 'quedan'} ${plan.quedan} de ${plan.a.cortes} · vence ${diaCorto(plan.a.vence).toLowerCase()}</small></span></button>` : ''}
                ${premioDe(t)?.tipo === 'gratis' ? `<button class="btn btn-l" data-cobrar="efectivo">${ic('gift')}Vino · corte gratis del club</button>`
                : `<div class="cobros">${Object.keys(MEDIOS).map((m) => `<button class="cobro" data-cobrar="${m}">${m === 'mp' ? '<span class="av av-mp">MP</span>' : `<span class="av">${ic(m === 'efectivo' ? 'cash' : 'bank')}</span>`}<span><b>${MEDIOS[m]}</b><small>${money(precioFinal(t, m))}</small></span></button>`).join('')}</div>`}` : ''}
            ${t.estado === 'vino' ? `<div class="pagado">${ic('check')}<span>${t.medio === 'abono' ? `Corte del ${esc(A.config.plan.nombre.toLowerCase())}` : `Cobrado <b>${money(t.monto)}</b> en ${MEDIOS[t.medio]?.toLowerCase() || '—'}`}</span></div>
                <p class="grupo">Cambiar medio de pago</p><div class="estados">${Object.keys(MEDIOS).map((m) => `<button data-medio="${m}" class="${t.medio === m ? 'sel e-confirmado' : ''}">${MEDIOS[m]}</button>`).join('')}</div>` : ''}
            <p class="grupo">Estado</p>
            <div class="estados">${['reservado', 'confirmado', 'novino', 'cancelado'].map((e) => `<button data-estado="${e}" class="e-${e} ${t.estado === e ? 'sel' : ''}">${ESTADOS[e]}</button>`).join('')}</div>
            <details class="editar" ${ed.abierto ? 'open' : ''}><summary>Cambiar día, hora o servicio</summary>
                <form class="campos" data-editar>
                    <label>Servicio<select name="serv">${A.servicios.map((x) => `<option value="${esc(x.id)}" ${ed.serv === x.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
                    <div class="dos"><label>Día<input name="dia" type="date" value="${ed.dia}"></label><label>Hora<input name="hora" type="time" step="300" value="${ed.hora}"></label></div>
                    ${ls.length ? `<div class="slots chicos">${ls.slice(0, 24).map((h) => `<button type="button" data-h="${h}" class="${ed.hora === h ? 'sel' : ''}">${h}</button>`).join('')}</div>` : '<p class="mini">No hay horarios libres ese día dentro del horario de atención. Igual podés poner una hora a mano.</p>'}
                    <label>Nota<input name="nota" value="${esc(ed.nota)}" maxlength="80" placeholder="Ej: viene con el hijo"></label>
                    <button class="btn">Guardar cambios</button>
                </form></details>
        </div>`, 'turno');
        const sh = $('#sheet');
        const guardar = async (cambios, boton, msg) => {
            try {
                const r = await conCarga(boton, () => api('guardarTurno', { id: t.id, ...cambios }, true));
                Object.assign(t, r.turno); sucio(); cerrarHoja(); render(); toast(msg);
            } catch { /* toast */ }
        };
        $$('[data-cobrar]', sh).forEach((b) => b.onclick = () => { const m = b.dataset.cobrar, monto = precioFinal(t, m); guardar({ estado: 'vino', medio: m, monto, premio: !!premioDe(t) }, b, monto ? `Cobrado ${money(monto)} en ${MEDIOS[m].toLowerCase()}.` : 'Corte gratis del club registrado.'); });
        $('[data-cobrar-plan]', sh)?.addEventListener('click', (e) => guardar({ estado: 'vino', medio: 'abono', abono: plan.a.id, monto: 0, premio: false }, e.currentTarget, `Corte del plan. Le ${plan.quedan - 1 === 1 ? 'queda' : 'quedan'} ${plan.quedan - 1}.`));
        $$('[data-medio]', sh).forEach((b) => b.onclick = () => { const m = b.dataset.medio; guardar({ estado: 'vino', medio: m, monto: precioFinal(t, m), premio: !!premioDe(t) }, b, `Cambiado a ${MEDIOS[m].toLowerCase()}.`); });
        $$('[data-estado]', sh).forEach((b) => b.onclick = () => { if (t.estado !== b.dataset.estado) guardar({ estado: b.dataset.estado, premio: false }, b, b.dataset.estado === 'cancelado' ? 'Turno cancelado. Le avisamos por email.' : `Estado: ${ESTADOS[b.dataset.estado]}`); });
        const fm = $('[data-editar]', sh);
        fm.onchange = (e) => { if (['serv', 'dia'].includes(e.target.name)) { const d = new FormData(fm); ed.serv = d.get('serv'); ed.dia = d.get('dia'); ed.hora = d.get('hora'); ed.nota = d.get('nota'); ed.abierto = true; pintar(); } };
        $$('[data-h]', fm).forEach((b) => b.onclick = () => { fm.hora.value = b.dataset.h; $$('[data-h]', fm).forEach((x) => x.classList.toggle('sel', x === b)); });
        fm.onsubmit = (e) => { e.preventDefault(); const d = new FormData(fm); guardar({ serv: d.get('serv'), dia: d.get('dia'), hora: d.get('hora'), nota: d.get('nota').trim() }, $('button:not([type])', fm), 'Turno actualizado.'); };
    };
    pintar();
}

function abrirNuevo(idCliente) {
    const st = { cli: idCliente || '', serv: A.servicios.find((s) => s.activo)?.id, dia: ui.dia < HOY ? HOY : ui.dia, hora: '' };
    const pintar = () => {
        const ls = libres(st.dia, servicio(st.serv).minutos, datosDisp());
        if (!st.hora || !ls.includes(st.hora)) st.hora = st.hora && !ls.length ? st.hora : ls[0] || st.hora;
        const k = st.cli ? club(st.cli) : null;
        const lista = A.clientes.slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
        hoja(`<div class="hoja-h"><span></span><div class="hoja-t"><b id="sheet-title">Nuevo turno</b></div><button class="ib" data-cerrar aria-label="Cerrar">${ic('x')}</button></div>
        <form class="hoja-c campos" id="f-nuevo">
            <label>Cliente<select name="cli"><option value="">+ Cliente nuevo</option>${lista.map((c) => `<option value="${esc(c.id)}" ${st.cli === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
            ${st.cli ? '' : '<div class="dos"><label>Nombre<input name="nombre" required></label><label>WhatsApp<input name="tel" type="tel"></label></div><label>Email <em>opcional, para mandarle la confirmación</em><input name="email" type="email"></label>'}
            <label>Servicio<select name="serv">${A.servicios.filter((s) => s.activo).map((s) => `<option value="${esc(s.id)}" ${st.serv === s.id ? 'selected' : ''}>${esc(s.nombre)} · ${money(s.precio)}</option>`).join('')}</select></label>
            <div class="dos"><label>Día<input name="dia" type="date" value="${st.dia}"></label><label>Hora<input name="hora" type="time" step="300" value="${st.hora}" required></label></div>
            ${ls.length ? `<div class="slots chicos">${ls.slice(0, 24).map((h) => `<button type="button" data-h="${h}" class="${st.hora === h ? 'sel' : ''}">${h}</button>`).join('')}</div>` : '<p class="mini">No hay horarios libres ese día. Podés poner una hora a mano.</p>'}
            ${k && k.socio && k.premioProx ? `<div class="club-box">${ic('gift')}<div><b>Su próximo corte es ${descPremio(k.premioProx)}</b><small>Se aplica cuando lo cobrás.</small></div></div>` : ''}
            <p class="err" id="n-err" role="alert"></p>
            <button class="btn btn-l">Guardar turno</button></form>`, 'nuevo');
        const fm = $('#f-nuevo');
        fm.onchange = (e) => { if (['cli', 'serv', 'dia'].includes(e.target.name)) { const d = new FormData(fm); st.cli = d.get('cli'); st.serv = d.get('serv'); st.dia = d.get('dia') || st.dia; st.hora = d.get('hora'); pintar(); } };
        $$('[data-h]', fm).forEach((b) => b.onclick = () => { fm.hora.value = b.dataset.h; $$('[data-h]', fm).forEach((x) => x.classList.toggle('sel', x === b)); });
        fm.onsubmit = async (e) => {
            e.preventDefault(); const d = new FormData(fm);
            const datos = { cliente: d.get('cli') || '', nombre: (d.get('nombre') || '').trim(), email: (d.get('email') || '').trim(), tel: (d.get('tel') || '').trim(), serv: d.get('serv'), dia: d.get('dia'), hora: d.get('hora') };
            if (!datos.cliente && datos.nombre.length < 2) { $('#n-err').textContent = 'Poné el nombre.'; return; }
            if (!datos.hora) { $('#n-err').textContent = 'Elegí la hora.'; return; }
            try {
                const r = await conCarga($('button.btn-l', fm), () => api('guardarTurno', datos, true));
                A.turnos.push(r.turno); if (!A.clientes.find((c) => c.id === r.cliente.id)) A.clientes.push(r.cliente);
                sucio(); ui.dia = r.turno.dia; cerrarHoja(); render(); toast('Turno guardado.');
            } catch (x) { $('#n-err').textContent = x.message; }
        };
    };
    pintar();
}

function abrirBloqueo() {
    hoja(`<div class="hoja-h"><span></span><div class="hoja-t"><b id="sheet-title">Bloquear horario</b></div><button class="ib" data-cerrar aria-label="Cerrar">${ic('x')}</button></div>
    <form class="hoja-c campos" id="f-bloq"><p class="lead-s">Para vacaciones, un trámite o un descanso. En ese rato nadie puede reservar desde la página.</p>
        <div class="dos"><label>Desde el día<input name="dia" type="date" value="${ui.dia}" required></label><label>Hasta el día<input name="hastaDia" type="date" value="${ui.dia}"></label></div>
        <label class="check"><input type="checkbox" name="entero" checked> Todo el día</label>
        <div class="dos horas-b" hidden><label>Desde<input name="desde" type="time" value="13:00"></label><label>Hasta<input name="hasta" type="time" value="14:00"></label></div>
        <label>Motivo <em>opcional</em><input name="motivo" maxlength="60" placeholder="Ej: vacaciones"></label>
        <p class="err" id="b-err" role="alert"></p><button class="btn btn-l">Bloquear</button></form>`, 'bloq');
    const fm = $('#f-bloq');
    fm.entero.onchange = () => { $('.horas-b', fm).hidden = fm.entero.checked; };
    fm.onsubmit = async (e) => {
        e.preventDefault(); const d = new FormData(fm), entero = d.has('entero');
        const desde = d.get('dia'), hasta = entero ? (d.get('hastaDia') || desde) : desde;
        if (hasta < desde) { $('#b-err').textContent = 'El último día tiene que ser después del primero.'; return; }
        const dias = []; for (let x = desde; x <= hasta && dias.length < 60; x = sumar(x, 1)) dias.push(x);
        try {
            await conCarga($('button', fm), async () => {
                for (const dia of dias) { const r = await api('guardarBloqueo', { dia, desde: entero ? '' : d.get('desde'), hasta: entero ? '' : d.get('hasta'), motivo: d.get('motivo').trim() }, true); A.bloqueos.push(r.bloqueo); }
            });
            const choques = dias.flatMap((x) => delDia(x).filter(activo));
            cerrarHoja(); render(); toast(choques.length ? `Bloqueado. Ojo: ya hay ${choques.length} turno(s) reservado(s) en ese rango.` : 'Horario bloqueado.');
        } catch { /* toast */ }
    };
}

/* ───────── Clientes ───────── */
function vClientes() {
    const q = normal(ui.q);
    const cs = A.clientes.filter((c) => normal(c.nombre + ' ' + c.email + ' ' + c.tel).includes(q))
        .map((c) => { const vs = deCli(c.id).filter((t) => t.estado === 'vino'); return { c, n: vs.length, ult: vs.reduce((m, t) => t.dia > m ? t.dia : m, '') }; })
        .sort((a, b) => b.ult.localeCompare(a.ult) || a.c.nombre.localeCompare(b.c.nombre));
    const vis = cs.slice(0, 80);
    return `<header class="adm-h"><div><p class="eyebrow">${A.clientes.length} clientes</p><h1>Clientes</h1></div><div class="dia-nav"><button class="btn btn-s btn-g" data-exportar>Exportar</button><button class="btn btn-s" data-nuevo-cli>${ic('plus')}<span>Cliente</span></button></div></header>
    <label class="buscar">${ic('search')}<input id="q" value="${esc(ui.q)}" placeholder="Buscar por nombre, email o teléfono" aria-label="Buscar clientes"></label>
    <ul class="lista clientes">${vis.map(({ c, n, ult }) => { const k = club(c.id); return `<li><button class="fila" data-cliente="${esc(c.id)}">
        <span class="av">${iniciales(c.nombre)}</span><span class="fila-txt"><b>${esc(c.nombre)}</b><small>${n} visita${n === 1 ? '' : 's'}${ult ? ' · última ' + diaCorto(ult).toLowerCase() : ''}</small></span>
        <span class="fila-der">${(() => { const pl = A.config.plan?.on ? planDe(c.id) : null; return pl && pl.vigente ? `<i class="pill p-confirmado">Plan · ${pl.quedan}</i>` : ''; })()}${k.socio ? (k.premioProx ? `<i class="pill p-premio">${ic('gift')}Próximo ${descPremio(k.premioProx)}</i>` : `<i class="mini-sellos">${Array.from({ length: k.L }, (_, i) => `<i class="${i < k.sellos ? 'on' : ''}"></i>`).join('')}</i>`) : ''}</span></button></li>`; }).join('') || '<li class="vacio">No hay clientes con esa búsqueda.</li>'}</ul>
    ${cs.length > 80 ? `<p class="mini">Mostrando 80 de ${cs.length}. Buscá para encontrar al resto.</p>` : ''}`;
}
function abrirCliente(id) {
    const c = id ? cliente(id) : { nombre: '', email: '', tel: '', club: true, notas: '' }, k = id ? club(id) : null;
    const ts = id ? deCli(id).slice().sort((a, b) => (b.dia + b.hora).localeCompare(a.dia + a.hora)) : [];
    const gastado = ts.reduce((s, t) => s + (t.estado === 'vino' ? +t.monto || 0 : 0), 0);
    hoja(`<div class="hoja-h"><span></span><div class="hoja-t"><b id="sheet-title">${id ? 'Cliente' : 'Nuevo cliente'}</b></div><button class="ib" data-cerrar aria-label="Cerrar">${ic('x')}</button></div>
    <div class="hoja-c">
        ${id ? `<div class="resumen"><div><small>Visitas</small><b>${ts.filter((t) => t.estado === 'vino').length}</b></div><div><small>Gastó</small><b>${money(gastado)}</b></div></div>` : ''}
        ${id && A.config.club.on && k.socio ? `<div class="club-card"><div class="cc-top">${logo()}<span>Tarjeta del club</span></div>${sellosHtml(k.sellos, A.config.club)}
            <p class="cc-msg">${msgClub(k, A.config.club, true)} Lleva ${k.vinos} corte${k.vinos === 1 ? '' : 's'} en total.</p></div>` : ''}
        <form class="campos" id="f-cli">
            <label>Nombre<input name="nombre" required value="${esc(c.nombre)}"></label>
            <div class="dos"><label>Email<input name="email" type="email" value="${esc(c.email)}"></label><label>WhatsApp<input name="tel" type="tel" value="${esc(c.tel)}"></label></div>
            <label>Notas<input name="notas" value="${esc(c.notas || '')}" placeholder="Ej: degradé bajo, número 2"></label>
            ${A.config.club.on ? `<label class="check"><input type="checkbox" name="club" ${c.club ? 'checked' : ''}> Está en el club</label>` : ''}
            <button class="btn btn-g">Guardar datos</button></form>
        ${id && A.config.plan?.on ? (() => { const pl = planDe(id); const cfg = A.config.plan; return `<div class="plan-box">${ic('cal')}<div><b>${esc(cfg.nombre)}</b><small>${pl && pl.vigente ? `Activo: usó ${pl.usados} de ${pl.a.cortes} · vence ${diaCorto(pl.a.vence).toLowerCase()}` : pl ? `El último venció o se terminó (${diaCorto(pl.a.dia).toLowerCase()}).` : 'No tiene plan.'}</small></div><button class="btn btn-s" data-cobrar-abono>${pl && pl.vigente ? 'Renovar' : 'Cobrar plan'}</button></div>`; })() : ''}
        ${id ? `<p class="grupo">Historial</p>
        <ul class="hist">${ts.slice(0, 15).map((t) => `<li><span>${diaCorto(t.dia)} ${t.hora}</span><b>${esc(servicio(t.serv).nombre)}${t.estado === 'vino' ? `<small> · ${money(t.monto)}</small>` : ''}</b><em class="p-${t.estado}">${t.premio ? 'premio · ' : ''}${ESTADOS[t.estado]}</em></li>`).join('') || '<li class="vacio">Sin turnos.</li>'}</ul>
        <button class="btn btn-l" data-turno-cli>${ic('plus')}Darle un turno</button>` : ''}
    </div>`, 'cliente');
    $('#f-cli').onsubmit = async (e) => {
        e.preventDefault(); const d = new FormData(e.target);
        if ((d.get('nombre') || '').trim().length < 2) { toast('Poné el nombre.'); return; }
        try {
            const r = await conCarga($('button', e.target), () => api('guardarCliente', { id: id || '', nombre: d.get('nombre').trim(), email: d.get('email').trim(), tel: d.get('tel').trim(), notas: d.get('notas').trim(), club: d.has('club') }, true));
            const i = A.clientes.findIndex((x) => x.id === r.cliente.id); if (i >= 0) A.clientes[i] = r.cliente; else A.clientes.push(r.cliente);
            sucio(); render(); toast('Cliente guardado.'); if (!id) abrirCliente(r.cliente.id);
        } catch { /* */ }
    };
    $('#sheet [data-turno-cli]')?.addEventListener('click', () => abrirNuevo(id));
    $('#sheet [data-cobrar-abono]')?.addEventListener('click', () => abrirAbono(id));
}
function abrirAbono(idc) {
    const cfg = A.config.plan, c = cliente(idc), pl = planDe(idc);
    const desde = pl && pl.vigente ? sumar(pl.a.vence, 1) : HOY;
    hoja(`<div class="hoja-h"><span></span><div class="hoja-t"><b id="sheet-title">${esc(cfg.nombre)}</b></div><button class="ib" data-cerrar aria-label="Cerrar">${ic('x')}</button></div>
    <form class="hoja-c campos" id="f-abono">
        <div class="t-cli"><span class="av av-l">${iniciales(c.nombre)}</span><div><b>${esc(c.nombre)}</b><small>${cfg.cortes} cortes · vence a los ${cfg.dias} días</small></div></div>
        <div class="dos"><label>Monto<input name="monto" type="number" min="0" step="500" value="${cfg.precio}"></label><label>Empieza<input name="dia" type="date" value="${desde}"></label></div>
        <p class="grupo">¿Cómo pagó?</p>
        <div class="cobros">${Object.keys(MEDIOS).map((m) => `<button type="button" class="cobro" data-m="${m}">${m === 'mp' ? '<span class="av av-mp">MP</span>' : `<span class="av">${ic(m === 'efectivo' ? 'cash' : 'bank')}</span>`}<span><b>${MEDIOS[m]}</b></span></button>`).join('')}</div>
        <p class="mini">El cobro entra en Caja el día que empieza. Los cortes del plan no suman sellos del club.</p></form>`, 'abono');
    const fm = $('#f-abono');
    $$('[data-m]', fm).forEach((b) => b.onclick = async () => {
        const d = new FormData(fm);
        try {
            const r = await conCarga(b, () => api('guardarAbono', { cliente: idc, monto: +d.get('monto') || 0, dia: d.get('dia') || HOY, medio: b.dataset.m }, true));
            A.abonos.push(r.abono); render(); abrirCliente(idc); toast(`Plan cobrado: ${money(r.abono.monto)} en ${MEDIOS[r.abono.medio].toLowerCase()}.`);
        } catch { /* */ }
    });
}

/* ───────── Caja ───────── */
const DIV = { diaria: 1, semanal: 7, quincenal: 15 };
const montoFijo = (g, mes) => g.ajustes?.[mes] ?? g.monto;
const fijoDia = (g, d) => g.frec === 'mensual' ? montoFijo(g, d.slice(0, 7)) / diasMes(d) : montoFijo(g, d.slice(0, 7)) / DIV[g.frec];
function diasEntre(a, b) { const out = []; for (let d = a; d <= b; d = sumar(d, 1)) out.push(d); return out; }
function resultado(a, b) {
    const R = { ingresos: 0, planes: 0, nPlanes: 0, medios: { efectivo: 0, transferencia: 0, mp: 0 }, cortes: 0, fijos: 0, fijosDet: {}, variables: 0, porDia: [] };
    for (const d of diasEntre(a, b)) {
        let ing = 0, gas = 0;
        for (const t of delDia(d)) if (t.estado === 'vino') { const m = +t.monto || 0; R.ingresos += m; ing += m; R.cortes++; if (R.medios[t.medio] != null) R.medios[t.medio] += m; }
        for (const a of A.abonos || []) if (a.dia === d) { const m = +a.monto || 0; R.planes += m; R.ingresos += m; ing += m; R.nPlanes++; if (R.medios[a.medio] != null) R.medios[a.medio] += m; }
        for (const g of A.gastosFijos) { const x = fijoDia(g, d); R.fijos += x; R.fijosDet[g.id] = (R.fijosDet[g.id] || 0) + x; gas += x; }
        for (const v of A.gastosVar) if (v.dia === d) { R.variables += +v.monto || 0; gas += +v.monto || 0; }
        R.porDia.push({ d, ing, gas });
    }
    R.neto = R.ingresos - R.fijos - R.variables;
    return R;
}
function rangoCaja() {
    const { per, ref } = ui.caja;
    if (per === 'dia') return [ref, ref];
    if (per === 'semana') { const a = sumar(ref, -((fecha(ref).getDay() + 6) % 7)); return [a, sumar(a, 6)]; }
    return [ref.slice(0, 8) + '01', ref.slice(0, 8) + pad(diasMes(ref))];
}
function vCaja() {
    const [a, b] = rangoCaja(), R = resultado(a, b), ver = ui.caja.ver, mes = ui.caja.ref.slice(0, 7), dia = ui.caja.per === 'dia';
    const big = ver === 'ingresos' ? R.ingresos : R.neto;
    const titulo = dia ? diaLargo(a) : ui.caja.per === 'semana' ? `Semana del ${fecha(a).getDate()} al ${fecha(b).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })}` : fecha(a).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
    const totMed = R.medios.efectivo + R.medios.transferencia + R.medios.mp || 1;
    const maxDia = Math.max(1, ...R.porDia.map((x) => Math.max(x.ing, x.gas)));
    const linea = (t, v, cls = '', sub = '') => `<li class="${cls}"><span>${t}${sub ? `<small>${sub}</small>` : ''}</span><b>${money(v)}</b></li>`;
    return `<header class="adm-h"><div><p class="eyebrow">Contabilidad</p><h1>Caja</h1></div>
        <div class="dia-nav"><button class="ib" data-caja-mov="-1" aria-label="Anterior">${ic('back')}</button>
        <div class="seg seg-l">${[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']].map(([k, t]) => `<button data-caja-per="${k}" aria-pressed="${ui.caja.per === k}">${t}</button>`).join('')}</div>
        <button class="ib" data-caja-mov="1" aria-label="Siguiente">${ic('next')}</button></div></header>
    <p class="caja-rango">${titulo}</p>
    <div class="seg seg-l caja-ver">${[['ingresos', 'Solo ingresos'], ['neto', 'Ingresos − gastos']].map(([k, t]) => `<button data-caja-ver="${k}" aria-pressed="${ver === k}">${t}</button>`).join('')}</div>
    <div class="caja-top">
        <div class="caja-big ${big < 0 ? 'neg' : ''}"><small>${ver === 'ingresos' ? 'Ingresos' : 'Resultado neto'}</small><b>${money(big)}</b><span>${R.cortes} servicios cobrados</span></div>
        <div class="panel medios"><h3>Por medio de pago</h3>
            <div class="barra-med">${Object.keys(MEDIOS).map((m) => `<i class="m-${m}" style="width:${R.medios[m] / totMed * 100}%"></i>`).join('')}</div>
            <ul class="mini-lista">${Object.keys(MEDIOS).map((m) => `<li><span><i class="dot m-${m}"></i>${MEDIOS[m]}</span><strong>${money(R.medios[m])}</strong></li>`).join('')}</ul></div>
    </div>
    ${!dia ? `<div class="panel barras-p"><h3>Ingresos y gastos por día</h3><div class="barras">${R.porDia.map((x) => `<div class="bd" title="${diaCorto(x.d)}: ingresos ${money(x.ing)} · gastos ${money(x.gas)}"><i class="in" style="height:${x.ing / maxDia * 100}%"></i><i class="ga" style="height:${x.gas / maxDia * 100}%"></i><small>${fecha(x.d).getDate()}</small></div>`).join('')}</div>
        <p class="leyenda-c"><span class="in">Ingresos</span><span class="ga">Gastos</span></p></div>` : ''}
    <div class="dos-col">
        <section class="panel"><h3>Detalle</h3><ul class="libro">
            ${linea('Servicios', R.ingresos - R.planes, 'pos', `${R.cortes} cortes`)}${R.nPlanes || A.config.plan?.on ? linea('Planes', R.planes, 'pos', `${R.nPlanes} cobrado${R.nPlanes === 1 ? '' : 's'}`) : ''}
            ${ver === 'neto' ? linea('Gastos fijos', -R.fijos, 'neg', dia ? 'la parte de este día' : 'la parte de este período') + linea('Consumibles y otros', -R.variables, 'neg') : ''}
            <li class="tot"><span>${ver === 'ingresos' ? 'Ingresos' : 'Neto'}</span><b>${money(big)}</b></li></ul></section>
        <section class="panel"><h3>Gastos variables</h3>
            <ul class="mini-lista">${A.gastosVar.filter((v) => v.dia >= a && v.dia <= b).sort((x, y) => y.dia.localeCompare(x.dia)).slice(0, 10).map((v) => `<li><span><b>${esc(v.concepto)}</b><small>${diaCorto(v.dia)}</small></span><strong>${money(v.monto)}</strong><button class="ib chico" data-borrar-var="${esc(v.id)}" aria-label="Borrar">${ic('trash')}</button></li>`).join('') || '<li class="vacio">Sin gastos variables en este período.</li>'}</ul>
            <button class="btn btn-g btn-s" data-variable>${ic('plus')}Cargar gasto</button></section>
    </div>
    <section class="panel"><h3>Gastos fijos <span class="cnt">${fecha(mes + '-15').toLocaleDateString('es-AR', { month: 'long' })}</span></h3>
        <ul class="mini-lista">${A.gastosFijos.map((g) => `<li><button data-fijo="${esc(g.id)}"><span class="fl"><b>${esc(g.nombre)}</b><small>${FRECS[g.frec]} · ${money(montoFijo(g, mes))}${g.ajustes?.[mes] != null ? ' · ajustado este mes' : ''}${dia ? ` · hoy ${money(R.fijosDet[g.id] || 0)}` : ''}</small></span></button></li>`).join('') || '<li class="vacio">Todavía no cargaste gastos fijos.</li>'}</ul>
        <button class="btn btn-g btn-s" data-fijo="">${ic('plus')}Agregar gasto fijo</button>
        <p class="mini">Se cuentan solos todos los meses. Tocá uno para cambiar el monto de un mes puntual o el de siempre. En la vista del día, el gasto mensual se reparte entre los días del mes.</p></section>`;
}
function abrirFijo(id) {
    const g = A.gastosFijos.find((x) => x.id === id), mes = ui.caja.ref.slice(0, 7), nomMes = fecha(mes + '-15').toLocaleDateString('es-AR', { month: 'long' });
    const enLista = g ? OPC_FIJOS.includes(g.nombre) : true;
    hoja(`<div class="hoja-h"><span></span><div class="hoja-t"><b id="sheet-title">${g ? esc(g.nombre) : 'Nuevo gasto fijo'}</b></div><button class="ib" data-cerrar aria-label="Cerrar">${ic('x')}</button></div>
    <form class="hoja-c campos" id="f-fijo">
        <label>Concepto<select name="opc">${OPC_FIJOS.map((o) => `<option ${g?.nombre === o ? 'selected' : ''}>${o}</option>`).join('')}<option value="otro" ${!enLista ? 'selected' : ''}>Otro…</option></select></label>
        <label class="otro" ${enLista ? 'hidden' : ''}>Nombre<input name="nombre" value="${esc(g && !enLista ? g.nombre : '')}"></label>
        <div class="dos"><label>Monto de siempre<input name="monto" type="number" min="0" step="100" value="${g?.monto || ''}" required></label>
        <label>Frecuencia<select name="frec">${Object.entries(FRECS).map(([k, t]) => `<option value="${k}" ${(g?.frec || 'mensual') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
        ${g ? `<div class="club-box">${ic('cal')}<div><b>Solo ${nomMes}</b><small>Si este mes vino distinto, cambialo acá. Los demás meses siguen igual.</small>
            <label style="margin-top:8px">Monto de ${nomMes}<input name="ajuste" type="number" min="0" step="100" value="${g.ajustes?.[mes] ?? ''}" placeholder="${g.monto}"></label></div></div>` : ''}
        <button class="btn btn-l">Guardar</button>
        ${g ? '<button type="button" class="link" data-borrar style="justify-self:center">Eliminar gasto</button>' : ''}
    </form>`, 'fijo');
    const fm = $('#f-fijo');
    fm.opc.onchange = () => { $('.otro', fm).hidden = fm.opc.value !== 'otro'; };
    fm.onsubmit = async (e) => {
        e.preventDefault(); const d = new FormData(fm);
        const ajustes = { ...(g?.ajustes || {}) };
        if (g) { const aj = d.get('ajuste'); if (aj !== '' && aj != null) ajustes[mes] = +aj; else delete ajustes[mes]; }
        const datos = { id: g?.id || '', nombre: d.get('opc') === 'otro' ? (d.get('nombre') || '').trim() || 'Otro' : d.get('opc'), monto: +d.get('monto') || 0, frec: d.get('frec'), ajustes };
        try {
            const r = await conCarga($('button.btn-l', fm), () => api('guardarFijo', datos, true));
            const i = A.gastosFijos.findIndex((x) => x.id === r.gasto.id); if (i >= 0) A.gastosFijos[i] = r.gasto; else A.gastosFijos.push(r.gasto);
            cerrarHoja(); render(); toast('Gasto guardado.');
        } catch { /* */ }
    };
    $('[data-borrar]', fm)?.addEventListener('click', async (e) => {
        try { await conCarga(e.currentTarget, () => api('borrarFijo', { id: g.id }, true)); A.gastosFijos = A.gastosFijos.filter((x) => x !== g); cerrarHoja(); render(); toast('Gasto eliminado.'); } catch { /* */ }
    });
}
function abrirVariable() {
    hoja(`<div class="hoja-h"><span></span><div class="hoja-t"><b id="sheet-title">Cargar gasto</b></div><button class="ib" data-cerrar aria-label="Cerrar">${ic('x')}</button></div>
    <form class="hoja-c campos" id="f-var">
        <label>Concepto<input name="concepto" list="conceptos" required placeholder="Ej: navajas descartables"><datalist id="conceptos">${['Navajas descartables', 'Toallas descartables', 'Talco y loción', 'Capas y cuellos', 'Productos de limpieza', 'Café y agua'].map((c) => `<option value="${c}">`).join('')}</datalist></label>
        <div class="dos"><label>Monto<input name="monto" type="number" min="0" step="100" required></label><label>Día<input name="dia" type="date" value="${ui.caja.per === 'dia' ? ui.caja.ref : HOY}"></label></div>
        <button class="btn btn-l">Guardar</button></form>`, 'var');
    $('#f-var').onsubmit = async (e) => {
        e.preventDefault(); const d = new FormData(e.target);
        try {
            const r = await conCarga($('button', e.target), () => api('guardarVariable', { dia: d.get('dia') || HOY, concepto: d.get('concepto').trim(), monto: +d.get('monto') || 0 }, true));
            A.gastosVar.push(r.gasto); cerrarHoja(); render(); toast('Gasto cargado.');
        } catch { /* */ }
    };
}

/* ───────── Métricas ───────── */
const PERIODOS = [[7, '7 días'], [15, '15 días'], [30, '30 días'], [90, '3 meses'], [180, '6 meses'], [270, '9 meses'], [365, '1 año']];
function vMetricas() {
    const N = ui.met, desde = sumar(HOY, -N), hasta = sumar(HOY, -1);
    const ts = []; for (const d of diasEntre(desde, hasta)) ts.push(...delDia(d));
    const total = ts.length, vino = ts.filter((t) => t.estado === 'vino'), canc = ts.filter((t) => t.estado === 'cancelado').length, nov = ts.filter((t) => t.estado === 'novino').length;
    const fact = vino.reduce((s, t) => s + (+t.monto || 0), 0);
    const primera = new Map();
    for (const t of A.turnos) if (t.estado === 'vino') { const p = primera.get(t.cliente); if (!p || t.dia < p) primera.set(t.cliente, t.dia); }
    const esNuevo = (t) => primera.get(t.cliente) === t.dia;
    const clientesU = new Set(vino.map((t) => t.cliente)), nuevos = new Set(vino.filter(esNuevo).map((t) => t.cliente));
    const DS = [1, 2, 3, 4, 5, 6, 0].filter((d) => (A.config.horarios[d] || []).length);
    const todas = DS.flatMap((d) => A.config.horarios[d]);
    const h0 = Math.floor(Math.min(...todas.map((f) => f[0]), 540) / 60), h1 = Math.ceil(Math.max(...todas.map((f) => f[1]), 1200) / 60);
    const HS = Array.from({ length: Math.max(1, h1 - h0) }, (_, i) => h0 + i);
    const heat = {}; let maxH = 1;
    vino.forEach((t) => { const k = fecha(t.dia).getDay() + '-' + Math.floor(mins(t.hora) / 60); heat[k] = (heat[k] || 0) + 1; maxH = Math.max(maxH, heat[k]); });
    const pico = Object.entries(heat).sort((a, b) => b[1] - a[1])[0];
    const porDia = {}; vino.forEach((t) => porDia[t.dia] = (porDia[t.dia] || 0) + 1);
    const record = Object.entries(porDia).sort((a, b) => b[1] - a[1])[0];
    const porSem = {}, cntSem = {};
    Object.entries(porDia).forEach(([d, n]) => { const w = fecha(d).getDay(); porSem[w] = (porSem[w] || 0) + n; cntSem[w] = (cntSem[w] || 0) + 1; });
    const mejorDia = Object.keys(porSem).sort((a, b) => porSem[b] / cntSem[b] - porSem[a] / cntSem[a])[0];
    const franjasM = [['Mañana', (m) => m < 780], ['Siesta', (m) => m >= 780 && m < 1020], ['Tarde', (m) => m >= 1020]];
    const fr = franjasM.map(([n, f]) => [n, vino.filter((t) => f(mins(t.hora))).length]).sort((a, b) => b[1] - a[1]);
    const creados = Array(24).fill(0); ts.forEach((t) => { if (t.creado && t.creado.length >= 13) creados[+t.creado.slice(11, 13)]++; });
    const maxC = Math.max(1, ...creados), picoC = creados.indexOf(Math.max(...creados));
    const porServ = {}; vino.forEach((t) => { porServ[t.serv] = porServ[t.serv] || [0, 0]; porServ[t.serv][0]++; porServ[t.serv][1] += +t.monto || 0; });
    const de10 = total ? Math.round((canc + nov) / total * 10) : 0;
    return `<header class="adm-h"><div><p class="eyebrow">Últimos ${PERIODOS.find((x) => x[0] === N)[1]}</p><h1>Métricas</h1></div></header>
    <div class="pros met-per">${PERIODOS.map(([n, t]) => `<button class="chip ${N === n ? 'on' : ''}" data-met="${n}">${t}</button>`).join('')}</div>
    <div class="kpis">
        <div><small>Reservas</small><b>${total}</b><span>${vino.length} vinieron</span></div>
        <div><small>Cancelaciones</small><b>${pct(total ? (canc + nov) / total : 0)}</b><span>de cada 10, ${de10} no vienen · ${canc} cancelaron, ${nov} no vinieron</span></div>
        <div><small>Facturación</small><b>${money(fact)}</b><span>ticket promedio ${money(vino.length ? fact / vino.length : 0)}</span></div>
        <div><small>Clientes</small><b>${clientesU.size}</b><span>${nuevos.size} nuevos · ${clientesU.size - nuevos.size} volvieron</span></div>
    </div>
    <div class="destacados">
        <div><small>Horario pico</small><b>${pico ? `${DIAS_C[+pico[0].split('-')[0]]} ${pico[0].split('-')[1]} h` : '–'}</b><span>la hora con más turnos</span></div>
        <div><small>Mejor día</small><b>${mejorDia != null ? DIAS[mejorDia] : '–'}</b><span>${mejorDia != null ? `promedio ${Math.round(porSem[mejorDia] / cntSem[mejorDia])} turnos` : ''}</span></div>
        <div><small>Franja más llena</small><b>${vino.length ? fr[0][0] : '–'}</b><span>${vino.length ? pct(fr[0][1] / vino.length) + ' de los turnos' : ''}</span></div>
        <div><small>Día récord</small><b>${record ? diaCorto(record[0]) : '–'}</b><span>${record ? record[1] + ' turnos' : ''}</span></div>
    </div>
    <div class="dos-col">
        <section class="panel"><h3>Cuándo se llena</h3>
            <div class="heat" style="grid-template-columns:40px repeat(${DS.length},1fr)"><span></span>${DS.map((d) => `<b>${DIAS_C[d]}</b>`).join('')}
            ${HS.map((h) => `<span>${h} h</span>${DS.map((d) => { const v = heat[d + '-' + h] || 0; return `<i style="--a:${v / maxH}" title="${DIAS_C[d]} ${h} h: ${v} turnos"></i>`; }).join('')}`).join('')}</div>
            <p class="mini">Cuanto más oscuro, más turnos en esa hora.</p></section>
        <section class="panel"><h3>A qué hora reservan</h3>
            <div class="barras barras-h">${creados.map((v, h) => `<div class="bd" title="${h} h: ${v} reservas"><i class="in" style="height:${v / maxC * 100}%"></i><small>${h % 3 === 0 ? h : ''}</small></div>`).join('')}</div>
            <p class="mini">${total ? `El pico es a las <b>${picoC} h</b>. Buen momento para publicar historias o mandar promos.` : 'Todavía no hay reservas en este período.'}</p></section>
    </div>
    <section class="panel"><h3>Servicios</h3><ul class="mini-lista">${Object.entries(porServ).sort((a, b) => b[1][0] - a[1][0]).map(([id, [n, m]]) => `<li><span><b>${esc(servicio(id).nombre)}</b><small>${n} veces · ${pct(n / vino.length)}</small></span><strong>${money(m)}</strong></li>`).join('') || '<li class="vacio">Sin datos en el período.</li>'}</ul></section>`;
}

/* ───────── Club ───────── */
function vClub() {
    const cl = A.config.club, P = premiosDe(cl), L = largoTarjeta(cl), socios = A.clientes.filter((c) => c.club), ks = socios.map((c) => ({ c, k: club(c.id) }));
    const listos = ks.filter((x) => x.k.premioProx), casi = ks.filter((x) => !x.k.premioProx && x.k.sig && x.k.sig.visita - x.k.proxima === 1);
    const wa = (c, txt) => c.tel ? `<a class="ib chico wa" href="https://wa.me/${telWa(c.tel)}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener" aria-label="WhatsApp">${ic('wa')}</a>` : '';
    return `<header class="adm-h"><div><p class="eyebrow">Fidelización</p><h1>Club de beneficios</h1></div>
        <label class="switch"><input type="checkbox" data-club-on ${cl.on ? 'checked' : ''}><span></span>${cl.on ? 'Activo' : 'Apagado'}</label></header>
    <p class="intro">Cada corte suma un sello. Cuando a un cliente le toca un corte con premio, el descuento se aplica solo al cobrarlo, y después del último premio la tarjeta vuelve a empezar.</p>
    <div class="club-grid">
        <form class="panel campos reglas" data-premios><h3>Los premios</h3>
            <div class="premios-ed">${P.map((p, i) => `<div class="pr-ed" data-i="${i}"><label>Corte n°<input name="visita" type="number" min="2" max="20" value="${p.visita}"></label>
                <label>Premio<select name="tipo"><option value="pct" ${p.tipo !== 'gratis' ? 'selected' : ''}>Descuento</option><option value="gratis" ${p.tipo === 'gratis' ? 'selected' : ''}>Gratis</option></select></label>
                <label class="pr-pct" ${p.tipo === 'gratis' ? 'hidden' : ''}>%<input name="pct" type="number" min="5" max="95" step="5" value="${p.pct || 50}"></label>
                <button type="button" class="ib chico" data-quitar-pr aria-label="Quitar">${ic('trash')}</button></div>`).join('')}</div>
            <div class="dos"><button type="button" class="btn btn-g btn-s" data-add-pr>${ic('plus')}Agregar premio</button><button class="btn btn-s">Guardar</button></div>
            <div class="regla-txt">${ic('gift')}<span>${esc(textoClub(cl)) || 'Sin premios'}. La tarjeta tiene ${L} sellos.</span></div></form>
        <div class="club-card muestra"><div class="cc-top">${logo()}<span>Así la ve tu cliente</span></div>${sellosHtml(Math.min(3, L - 1), cl)}<p class="cc-msg">${msgClub({ sellos: Math.min(3, L - 1), L, proxima: Math.min(4, L), premioProx: P.find((p) => +p.visita === Math.min(4, L)), sig: P.find((p) => +p.visita >= Math.min(4, L)) }, cl)}</p></div>
    </div>
    <div class="dos-col">
        <section class="panel"><h3>${ic('gift')}Su próximo corte tiene premio <span class="cnt">${listos.length}</span></h3>
            <ul class="mini-lista">${listos.slice(0, 20).map(({ c, k }) => `<li><button data-cliente="${esc(c.id)}"><b>${esc(c.nombre)}</b><small>${k.proxima}° corte · ${descPremio(k.premioProx)}</small></button>${wa(c, `Hola ${nombre1(c.nombre)}! Tu próximo corte en ${negocio().nombre} es ${descPremio(k.premioProx)}. ¿Te reservo un turno?`)}</li>`).join('') || '<li class="vacio">Nadie por ahora.</li>'}</ul></section>
        <section class="panel"><h3>${ic('star')}Les falta 1 <span class="cnt">${casi.length}</span></h3>
            <ul class="mini-lista">${casi.slice(0, 20).map(({ c, k }) => `<li><button data-cliente="${esc(c.id)}"><b>${esc(c.nombre)}</b><small>Un corte más y el ${k.sig.visita}° es ${descPremio(k.sig)}</small></button>${wa(c, `Hola ${nombre1(c.nombre)}! Te falta un corte para el ${k.sig.visita}°, que es ${descPremio(k.sig)}. ¿Te reservo?`)}</li>`).join('') || '<li class="vacio">Nadie por ahora.</li>'}</ul></section>
    </div>`;
}
async function guardarClub(cambios) {
    const club = { ...A.config.club, ...cambios };
    try { const r = await api('guardarConfig', { club }, true); A.config = r.config; render(); } catch { /* */ }
}

/* ───────── Ajustes ───────── */
function vAjustes() {
    const n = A.config.negocio, H = A.config.horarios;
    return `<header class="adm-h"><div><p class="eyebrow">Tu negocio</p><h1>Ajustes</h1></div></header>
    <div class="dos-col">
    <form class="panel campos" data-negocio><h3>${ic('brush')}Datos de la página</h3>
        <label>Nombre<input name="nombre" value="${esc(n.nombre)}" maxlength="40" required></label>
        <label>Bajada<input name="bajada" value="${esc(n.bajada || '')}" maxlength="50" placeholder="Ej: Barbería · Córdoba"></label>
        <label>Título de la portada<textarea name="hero" rows="2" maxlength="60">${esc(n.hero || '')}</textarea></label>
        <label>Texto de la portada<textarea name="desc" rows="2" maxlength="160">${esc(n.desc || '')}</textarea></label>
        <label>Dirección<input name="direccion" value="${esc(n.direccion || '')}"></label>
        <div class="dos"><label>Ciudad<input name="ciudad" value="${esc(n.ciudad || '')}"></label><label>Instagram<input name="instagram" value="${esc(n.instagram || '')}" placeholder="usuario"></label></div>
        <div class="dos"><label>WhatsApp<input name="wa" value="${esc(n.wa || '')}" placeholder="351 000 0000"></label><label>Color<input name="color" type="color" value="${esc(n.color || '#1A1A1A')}"></label></div>
        <button class="btn">Guardar datos</button></form>
    <div style="display:grid;gap:14px;align-content:start">
    <form class="panel campos" data-horarios><h3>${ic('clock')}Horarios de atención</h3>
        ${[1, 2, 3, 4, 5, 6, 0].map((d) => { const fr = H[d] || []; return `<div class="hor-dia" data-d="${d}"><label class="check"><input type="checkbox" name="abre${d}" ${fr.length ? 'checked' : ''}> <b>${DIAS[d]}</b></label>
            <div class="hor-fr" ${fr.length ? '' : 'hidden'}>${[0, 1].map((i) => `${i === 1 ? `<label class="check mini-c"><input type="checkbox" name="dos${d}" ${fr[1] ? 'checked' : ''}> Horario cortado (dos franjas)</label>` : ''}<span class="fr ${i === 1 && !fr[1] ? 'off' : ''}"><input type="time" name="a${d}_${i}" value="${fr[i] ? hhmm(fr[i][0]) : i ? '16:00' : '10:00'}" aria-label="Desde"><span>a</span><input type="time" name="b${d}_${i}" value="${fr[i] ? hhmm(fr[i][1]) : i ? '20:00' : '13:00'}" aria-label="Hasta"></span>`).join('')}</div></div>`; }).join('')}
        <div class="dos"><label>Turnos cada (minutos)<input name="paso" type="number" min="10" max="120" step="5" value="${+A.config.paso || 30}"></label>
        <label>Se puede reservar hasta<select name="diasMax">${[7, 14, 21, 30, 60].map((p) => `<option value="${p}" ${+A.config.diasMax === p ? 'selected' : ''}>${p} días antes</option>`).join('')}</select></label></div>
        <label>Anticipación mínima el mismo día<select name="anticipacionMin">${[0, 30, 60, 120, 180].map((p) => `<option value="${p}" ${+A.config.anticipacionMin === p ? 'selected' : ''}>${p ? (p < 60 ? p + ' min' : p / 60 + ' h') : 'Sin mínimo'}</option>`).join('')}</select></label>
        <button class="btn">Guardar horarios</button></form>
    </div></div>
    <form class="panel campos" data-servicios><h3>${ic('cash')}Servicios y precios</h3>
        <div class="serv-ed">${A.servicios.map((s, i) => filaServ(s, i)).join('')}</div>
        <div class="dos"><button type="button" class="btn btn-g btn-s" data-add-serv>${ic('plus')}Agregar servicio</button><button class="btn">Guardar servicios</button></div>
        <p class="mini">"Efectivo" es opcional: si cobrás distinto en efectivo, ponelo y se muestra en la página. "Entra en el plan" marca qué servicios se pueden usar con el plan mensual. Los servicios desactivados no se pueden reservar.</p></form>
    <form class="panel campos" data-plan><h3>${ic('cal')}Plan mensual</h3>
        <label class="switch"><input type="checkbox" name="on" ${A.config.plan?.on ? 'checked' : ''}><span></span>Ofrecer el plan</label>
        <div class="dos"><label>Nombre<input name="nombre" value="${esc(A.config.plan?.nombre || 'Plan semanal')}"></label><label>Precio<input name="precio" type="number" min="0" step="500" value="${A.config.plan?.precio || 0}"></label></div>
        <div class="dos"><label>Cortes<input name="cortes" type="number" min="1" max="30" value="${A.config.plan?.cortes || 4}"></label><label>Vence a los (días)<input name="dias" type="number" min="7" max="90" value="${A.config.plan?.dias || 30}"></label></div>
        <button class="btn btn-g">Guardar plan</button></form>
    <div class="dos-col">
    <section class="panel"><h3>${ic('ban')}Horarios bloqueados</h3>
        <ul class="mini-lista">${A.bloqueos.filter((b) => b.dia >= HOY).sort((a, b) => a.dia.localeCompare(b.dia)).slice(0, 20).map((b) => `<li><span><b>${diaCorto(b.dia)}</b><small>${b.desde ? `${b.desde} a ${b.hasta}` : 'Todo el día'}${b.motivo ? ' · ' + esc(b.motivo) : ''}</small></span><button class="ib chico" data-borrar-bloq="${esc(b.id)}" aria-label="Quitar">${ic('trash')}</button></li>`).join('') || '<li class="vacio">No hay bloqueos próximos.</li>'}</ul>
        <button class="btn btn-g btn-s" data-bloquear>${ic('ban')}Bloquear horario o día</button></section>
    <form class="panel campos" data-clave><h3>${ic('lock')}Clave del panel</h3>
        <label>Clave actual<input name="actual" type="password" autocomplete="current-password" required></label>
        <label>Clave nueva<input name="nueva" type="password" autocomplete="new-password" minlength="8" required></label>
        <button class="btn btn-g">Cambiar clave</button>
        <button type="button" class="link" data-salir style="justify-self:start">${ic('out')}Cerrar sesión</button></form>
    </div>`;
}
function filaServ(s, i) {
    return `<div class="sv-ed" data-i="${i}" data-id="${esc(s.id || '')}">
        <label class="sv-n">Servicio<input name="nombre" value="${esc(s.nombre)}" placeholder="Ej: Corte" required></label>
        <label>Minutos<input name="minutos" type="number" min="5" step="5" value="${s.minutos}"></label>
        <label>Precio<input name="precio" type="number" min="0" step="100" value="${s.precio || ''}"></label>
        <label>Efectivo<input name="precioEfectivo" type="number" min="0" step="100" value="${s.precioEfectivo || ''}" placeholder="Opcional"></label>
        <label class="sv-desc">Descripción<input name="desc" value="${esc(s.desc || '')}" placeholder="Una línea corta"></label>
        <span class="sv-acc"><label class="check mini-c"><input type="checkbox" name="activo" ${s.activo !== false ? 'checked' : ''}> Se puede reservar</label><label class="check mini-c"><input type="checkbox" name="enPlan" ${s.enPlan ? 'checked' : ''}> Entra en el plan</label>
        <button type="button" class="ib chico" data-mover="-1" aria-label="Subir">${ic('up')}</button><button type="button" class="ib chico" data-mover="1" aria-label="Bajar">${ic('down')}</button><button type="button" class="ib chico" data-quitar aria-label="Quitar">${ic('trash')}</button></span></div>`;
}
function leerServicios(fm) {
    return $$('.sv-ed', fm).map((r) => ({ id: r.dataset.id, nombre: $('[name=nombre]', r).value.trim(), minutos: +$('[name=minutos]', r).value || 30, precio: +$('[name=precio]', r).value || 0, precioEfectivo: +$('[name=precioEfectivo]', r).value || 0, enPlan: $('[name=enPlan]', r).checked, desc: $('[name=desc]', r).value.trim(), activo: $('[name=activo]', r).checked }));
}

/* ═════════ Hoja, toast, eventos ═════════ */
function hoja(html, tipo) {
    const d = $('#sheet');
    d.className = 'h-' + tipo; d.innerHTML = html;
    if (!d.open) d.showModal();
    $$('[data-cerrar]', d).forEach((b) => b.onclick = cerrarHoja);
}
function cerrarHoja() { const d = $('#sheet'); if (d.open) d.close(); }
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') cerrarHoja(); });
let tt;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 3600); }

function enlazar() {
    const R = $('#app');
    // Cliente
    $$('[data-reservar]', R).forEach((b) => b.onclick = () => abrirReserva(b.dataset.reservar || null));
    $$('[data-cuenta]', R).forEach((b) => b.onclick = () => abrirCuenta());
    // Login
    $('[data-login]', R)?.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            await conCarga($('button', e.target), async () => { const r = await api('login', { clave: new FormData(e.target).get('clave') }); setToken(r.token); await cargarPanel(); });
            render();
        } catch (x) { $('#l-err').textContent = x.message; }
    });
    // Panel
    $$('[data-vista]', R).forEach((b) => b.onclick = () => { ui.vista = b.dataset.vista; render(); scrollTo(0, 0); });
    $('[data-recargar]', R)?.addEventListener('click', async (e) => { try { await conCarga(e.currentTarget, cargarPanel); render(); toast('Datos actualizados.'); } catch { /* */ } });
    $$('[data-dia]', R).forEach((b) => b.onclick = () => { const n = +b.dataset.dia; ui.dia = n === 0 ? HOY : sumar(ui.dia, n); render(); });
    $('[data-fecha]', R)?.addEventListener('change', (e) => { if (e.target.value) { ui.dia = e.target.value; render(); } });
    $$('[data-turno]', R).forEach((b) => b.onclick = () => abrirTurno(b.dataset.turno));
    $$('[data-cliente]', R).forEach((b) => b.onclick = () => abrirCliente(b.dataset.cliente));
    $('[data-nuevo]', R)?.addEventListener('click', () => abrirNuevo());
    $('[data-nuevo-cli]', R)?.addEventListener('click', () => abrirCliente(null));
    $$('[data-bloquear]', R).forEach((b) => b.onclick = abrirBloqueo);
    $$('[data-borrar-bloq]', R).forEach((b) => b.onclick = async () => {
        try { await conCarga(b, () => api('borrarBloqueo', { id: b.dataset.borrarBloq }, true)); A.bloqueos = A.bloqueos.filter((x) => x.id !== b.dataset.borrarBloq); render(); toast('Bloqueo quitado.'); } catch { /* */ }
    });
    const q = $('#q', R);
    if (q) q.oninput = () => { ui.q = q.value; const p = q.selectionStart; render(); const nq = $('#q'); nq.focus(); nq.setSelectionRange(p, p); };
    $('[data-exportar]', R)?.addEventListener('click', () => {
        const csv = '﻿Nombre,Email,WhatsApp,Club,Visitas,Notas\r\n' + A.clientes.map((c) => [c.nombre, c.email, c.tel, c.club ? 'Sí' : 'No', deCli(c.id).filter((t) => t.estado === 'vino').length, c.notas].map((v) => `"${String(v ?? '').replace(/^[=+@-]/, "'").replace(/"/g, '""')}"`).join(',')).join('\r\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'clientes.csv'; a.click(); toast('Listado descargado.');
    });
    // Caja
    $$('[data-caja-per]', R).forEach((b) => b.onclick = () => { ui.caja.per = b.dataset.cajaPer; render(); });
    $$('[data-caja-ver]', R).forEach((b) => b.onclick = () => { ui.caja.ver = b.dataset.cajaVer; render(); });
    $$('[data-caja-mov]', R).forEach((b) => b.onclick = () => {
        const n = +b.dataset.cajaMov, c = ui.caja;
        if (c.per === 'dia') c.ref = sumar(c.ref, n); else if (c.per === 'semana') c.ref = sumar(c.ref, 7 * n);
        else { const d = fecha(c.ref.slice(0, 8) + '15'); d.setMonth(d.getMonth() + n); c.ref = ymd(d); }
        render();
    });
    $$('[data-fijo]', R).forEach((b) => b.onclick = () => abrirFijo(b.dataset.fijo));
    $('[data-variable]', R)?.addEventListener('click', abrirVariable);
    $$('[data-borrar-var]', R).forEach((b) => b.onclick = async () => {
        try { await conCarga(b, () => api('borrarVariable', { id: b.dataset.borrarVar }, true)); A.gastosVar = A.gastosVar.filter((x) => x.id !== b.dataset.borrarVar); render(); toast('Gasto borrado.'); } catch { /* */ }
    });
    // Métricas
    $$('[data-met]', R).forEach((b) => b.onclick = () => { ui.met = +b.dataset.met; render(); });
    // Club
    $('[data-club-on]', R)?.addEventListener('change', (e) => guardarClub({ on: e.target.checked }));
    const fp = $('[data-premios]', R);
    if (fp) {
        const leer = () => $$('.pr-ed', fp).map((r) => ({ visita: +$('[name=visita]', r).value || 0, tipo: $('[name=tipo]', r).value, pct: +$('[name=pct]', r).value || 50 }));
        const pintarP = (lista) => { A.config.club = { ...A.config.club, premios: lista }; render(); };
        $$('[name=tipo]', fp).forEach((x) => x.onchange = () => { $('.pr-pct', x.closest('.pr-ed')).hidden = x.value === 'gratis'; });
        $$('[data-quitar-pr]', fp).forEach((b) => b.onclick = () => { const l = leer(); l.splice(+b.closest('.pr-ed').dataset.i, 1); pintarP(l); });
        $('[data-add-pr]', fp).onclick = () => { const l = leer(); l.push({ visita: Math.max(0, ...l.map((x) => x.visita)) + 3, tipo: 'pct', pct: 50 }); pintarP(l); };
        fp.onsubmit = (e) => {
            e.preventDefault(); const l = leer();
            if (!l.length) { toast('Agregá al menos un premio.'); return; }
            if (l.some((x) => x.visita < 2)) { toast('Cada premio tiene que ser del 2° corte en adelante.'); return; }
            if (new Set(l.map((x) => x.visita)).size !== l.length) { toast('Hay dos premios en el mismo corte.'); return; }
            guardarClub({ premios: l.map((x) => x.tipo === 'gratis' ? { visita: x.visita, tipo: 'gratis', pct: 100 } : x) }).then(() => toast('Premios guardados.'));
        };
    }
    // Ajustes
    $('[data-negocio]', R)?.addEventListener('submit', async (e) => {
        e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
        Object.keys(d).forEach((k) => d[k] = String(d[k]).trim());
        try { const r = await conCarga($('button', e.target), () => api('guardarConfig', { negocio: { ...A.config.negocio, ...d } }, true)); A.config = r.config; render(); toast('Datos guardados. Ya se ven en la página.'); } catch { /* */ }
    });
    const fh = $('[data-horarios]', R);
    if (fh) {
        $$('.hor-dia', fh).forEach((el) => {
            const d = el.dataset.d;
            fh[`abre${d}`].onchange = () => { $('.hor-fr', el).hidden = !fh[`abre${d}`].checked; };
            fh[`dos${d}`].onchange = () => { $$('.fr', el)[1].classList.toggle('off', !fh[`dos${d}`].checked); };
        });
        fh.onsubmit = async (e) => {
            e.preventDefault();
            const horarios = {};
            for (const d of [0, 1, 2, 3, 4, 5, 6]) {
                horarios[d] = [];
                if (!fh[`abre${d}`].checked) continue;
                for (const i of [0, 1]) {
                    if (i === 1 && !fh[`dos${d}`].checked) continue;
                    const a = fh[`a${d}_${i}`].value, b = fh[`b${d}_${i}`].value;
                    if (!a || !b || mins(b) <= mins(a)) { toast(`Revisá el horario del ${DIAS[d].toLowerCase()}.`); return; }
                    horarios[d].push([mins(a), mins(b)]);
                }
                if (horarios[d][1] && horarios[d][1][0] < horarios[d][0][1]) { toast(`En el ${DIAS[d].toLowerCase()} la segunda franja tiene que empezar después de la primera.`); return; }
            }
            try {
                const r = await conCarga($('button.btn', fh), () => api('guardarConfig', { horarios, paso: Math.max(10, +fh.paso.value || 30), diasMax: +fh.diasMax.value, anticipacionMin: +fh.anticipacionMin.value }, true));
                A.config = r.config; render(); toast('Horarios guardados.');
            } catch { /* */ }
        };
    }
    const fs = $('[data-servicios]', R);
    if (fs) {
        const repintar = (lista) => { $('.serv-ed', fs).innerHTML = lista.map(filaServ).join(''); enlazarServ(); };
        const enlazarServ = () => {
            $$('[data-mover]', fs).forEach((b) => b.onclick = () => { const l = leerServicios(fs), i = +b.closest('.sv-ed').dataset.i, j = i + +b.dataset.mover; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; repintar(l); });
            $$('[data-quitar]', fs).forEach((b) => b.onclick = () => { const l = leerServicios(fs); l.splice(+b.closest('.sv-ed').dataset.i, 1); repintar(l); });
        };
        enlazarServ();
        $('[data-add-serv]', fs).onclick = () => { const l = leerServicios(fs); l.push({ nombre: '', minutos: 30, precio: 0, precioEfectivo: 0, desc: '', activo: true }); repintar(l); $$('.sv-ed [name=nombre]', fs).pop().focus(); };
        fs.onsubmit = async (e) => {
            e.preventDefault(); const servicios = leerServicios(fs).filter((s) => s.nombre);
            if (!servicios.length) { toast('Tiene que haber al menos un servicio.'); return; }
            try { const r = await conCarga($('button.btn:not(.btn-g)', fs), () => api('guardarServicios', { servicios }, true)); A.servicios = r.servicios; sucio(); render(); toast('Servicios guardados.'); } catch { /* */ }
        };
    }
    $('[data-plan]', R)?.addEventListener('submit', async (e) => {
        e.preventDefault(); const d = new FormData(e.target);
        const plan = { on: d.has('on'), nombre: d.get('nombre').trim() || 'Plan', precio: +d.get('precio') || 0, cortes: Math.max(1, +d.get('cortes') || 4), dias: Math.max(7, +d.get('dias') || 30) };
        try { const r = await conCarga($('button.btn', e.target), () => api('guardarConfig', { plan }, true)); A.config = r.config; render(); toast('Plan guardado.'); } catch { /* */ }
    });
    $('[data-clave]', R)?.addEventListener('submit', async (e) => {
        e.preventDefault(); const d = new FormData(e.target);
        try { await conCarga($('button.btn', e.target), () => api('cambiarClave', { actual: d.get('actual'), nueva: d.get('nueva') }, true)); e.target.reset(); toast('Clave cambiada.'); } catch { /* */ }
    });
    $('[data-salir]', R)?.addEventListener('click', async () => { try { await api('salir', {}, true); } catch { /* */ } setToken(''); A = null; render(); });
}

/* ═════════ Arranque ═════════ */
async function arrancar() {
    render();
    try {
        if (ui.modo === 'panel') { if (token()) { await cargarPanel(); } else { P = await api('publico'); } }
        else await cargarPublico();
    } catch (e) {
        if (ui.modo === 'cliente') $('#app').innerHTML = `<div class="cargando"><p>No pudimos cargar los turnos. ${esc(e.message)}</p><button class="btn" onclick="location.reload()">Reintentar</button></div>`;
    }
    render();
    const tk = new URLSearchParams(location.search).get('cancelar');
    if (tk && ui.modo === 'cliente') abrirCancelarLink(tk);
}
window.addEventListener('hashchange', async () => {
    const m = location.hash === '#panel' ? 'panel' : 'cliente';
    if (m === ui.modo) return;
    ui.modo = m;
    if (m === 'panel' && !A && token()) { render(); try { await cargarPanel(); } catch { /* */ } }
    if (m === 'cliente' && !P) { try { await cargarPublico(); } catch { /* */ } }
    render();
});
arrancar();
