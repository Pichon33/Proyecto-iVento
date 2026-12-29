// Pruebas de comportamiento del JavaScript real, sin paquetes externos.
// Ejecutar con Node.js: node tests/frontend.cjs
// La revisión visual en navegador complementa estos pequeños dobles del DOM.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

async function revisarFrontend(raiz=path.resolve(__dirname,'..')) {
    const fallos=[];let cantidad=0;
    const comprobar=(ok,mensaje)=>{cantidad++;if(!ok)fallos.push(mensaje);};
    const elementos=new Map(),manejadores={};
    function elemento() {
        const clases=new Set(['hidden']);
        return {innerHTML:'',textContent:'',dataset:{},attributes:{},listeners:{},elements:{categoria:{value:''}},
            classList:{add:c=>clases.add(c),remove:c=>clases.delete(c),contains:c=>clases.has(c),toggle(c,forzar){const activo=forzar===undefined?!clases.has(c):forzar;activo?clases.add(c):clases.delete(c);return activo;}},
            addEventListener(tipo,fn){this.listeners[tipo]=fn;},setAttribute(k,v){this.attributes[k]=String(v);},removeAttribute(k){delete this.attributes[k];},
            getAttribute(k){return this.attributes[k]??null;},querySelectorAll(){return [];}};
    }
    const doc={querySelector(){return null;},body:{dataset:{pagina:'eventos'}},getElementById(id){if(!elementos.has(id))elementos.set(id,elemento());return elementos.get(id);},querySelectorAll(){return [];},addEventListener(tipo,fn){manejadores[tipo]=fn;}};
    class DatosFormulario extends Map {constructor(form){super(Object.entries(form.valores));}}
    const contexto=vm.createContext({document:doc,location:{search:'',href:'http://localhost/index.php'},URLSearchParams,URL,FormData:DatosFormulario,console,setTimeout:()=>1,clearTimeout(){}});
    const ejecutar=codigo=>vm.runInContext(codigo,contexto);
    const fuente=fs.readFileSync(path.join(raiz,'public/js/experiencia.js'),'utf8');
    if(!/\niniciar\(\);\s*$/.test(fuente))throw Error('Revisar el arranque del archivo antes de ejecutar la prueba.');
    const sinArranque=fuente.replace(/\niniciar\(\);\s*$/,'');
    const categorias=fs.readFileSync(path.join(raiz,'public/js/categorias.js'),'utf8');
    ejecutar(categorias);
    ejecutar(sinArranque);

    contexto.contornoPrueba=JSON.parse(fs.readFileSync(path.join(raiz,'public/data/uruguay.geojson'),'utf8')).features[0].geometry.coordinates[0];
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/territorio.js'),'utf8'));
    ejecutar('frontera=contornoPrueba;solicitudFrontera=Promise.resolve(frontera)');
    const modulosMapa=['catalogo','mapa-base','mapa'].map(n=>fs.readFileSync(path.join(raiz,'public/js',n+'.js'),'utf8')).join('\n');
    ejecutar(modulosMapa);
    ejecutar('sesion={usuario:null}; dialogo.open=true; necesitaCuenta(42);');
    const enlacesAcceso=doc.getElementById('dialogo-contenido').innerHTML;
    comprobar(enlacesAcceso.includes('ruta=login&evento=42') && enlacesAcceso.includes('ruta=registro&evento=42'),'Ingresar o registrarse al guardar conserva el evento');
    ejecutar('necesitaCuenta(); dialogo.open=false;');
    comprobar(!doc.getElementById('dialogo-contenido').innerHTML.includes('&evento='),'Ingreso general sin evento de retorno');
    ejecutar("sesion={usuario:{id:7,admin:false},csrf:'prueba',hoy:'2026-10-28',categorias:[{nombre:'Música'},{nombre:'Deporte'}],ciudades:[]};");
    const html=ejecutar('interfazCatalogo()');
    comprobar(html.includes('<option>Música</option>') && html.includes('<option>Deporte</option>'),'Categorías disponibles antes de cargar la primera página de eventos');
    comprobar(['Hoy','Mañana','Este finde','Gratis','Cerca tuyo','Para vos','Finalizados'].every(t=>html.includes(t)),'Accesos rápidos y selección del catálogo');
    const muestra={id_evento:11,titulo:'<Ensayo>',categoria:'Música',estado:'Aprobado',fecha:'2026-11-21',hora:'19:00',ciudad:'Carmelo',precio_uyu:0};
    for (const [asistentes, pasado, texto] of [
        ['1', false, '1 va'], [2, false, '2 van'], [1, true, '1 anotado'], [3, true, '3 anotados']
    ]) {
        const evento = { ...muestra, asistentes, pasado };
        for (const render of [contexto.tarjetaCatalogo, contexto.tarjeta]) {
            const html = render(evento);
            comprobar(html.includes(texto) && !/\b1 (van|anotados)\b/.test(html), 'Asistencia en tarjeta: ' + texto);
        }
    }
    const tarjetaCat=contexto.tarjetaCatalogo(muestra);
    comprobar(tarjetaCat.includes('Carmelo') && tarjetaCat.includes('Gratis') && tarjetaCat.includes('&lt;Ensayo&gt;') && tarjetaCat.includes('musica.jpg'),'Tarjeta con portada de categoría y datos seguros');
    comprobar(contexto.destacadosCatalogo([])==='' && !contexto.destacadosCatalogo([muestra]).includes('data-paso'),'No mostrar controles sin otros destacados');
    const archivo=contexto.destacadosCatalogo([muestra,muestra].map(e=>({...e,pasado:true})));
    comprobar(archivo.includes('Destacados anteriores') && archivo.includes('Finalizado') && archivo.includes('Destacado siguiente'),'Archivo identificado y carrusel navegable');


    ejecutar(fs.readFileSync(path.join(raiz,'public/js/colecciones.js'),'utf8'));
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/guardados.js'),'utf8'));
    const guardado={...muestra,visibilidad:'publico',favorito:true,nombre_lugar:'Teatro de verano'};
    const varios=[guardado,{...guardado,ciudad:'Rosario',nombre_lugar:'Puerto',precio_uyu:30,fecha:'2026-11-23'}];
    const buscarGuardado=(q,f)=>contexto.filtrarGuardados(varios,q,f,'2026-11-20','Carmelo');
    comprobar(buscarGuardado('musica','todos').length===2 && buscarGuardado('verano','todos').length===1,'Buscar en Guardados por categoría sin tildes y por lugar');
    comprobar(buscarGuardado('ensayo','ciudad').length===1 && !buscarGuardado('Puerto','gratis').length,'Combinar texto, ciudad y precio en Guardados');
    comprobar(buscarGuardado('','finde').length===1 && !buscarGuardado('','hoy').length,'El fin de semana usa los mismos días que el mapa');
    const gruposG=contexto.agruparGuardados([{fecha:'2026-12-31'},{fecha:'2027-01-01'},{fecha:'2027-01-03'},{fecha:'2027-01-05'},{fecha:'2026-12-19',pasado:true}],'2026-12-31');
    comprobar(gruposG.map(([k])=>k).join('|')==='Hoy y mañana|Esta semana|Próximamente|Finalizados' && gruposG[0][1].length===2,'Separar Guardados por fecha al cambiar de año');
    const previa=contexto.paginaLista({nombre:'<Planes>',icono:'<script>',color:'<script>'},[guardado],true);
    comprobar(previa.includes('&lt;Planes&gt;')&&!previa.includes('iv-heart')&&!previa.includes('<script>'),'Vista previa de lista sin controles propios ni texto sin escapar');
    comprobar(ejecutar("eventoPublico({visibilidad:'publico',estado:'Aprobado'}) && !eventoPublico({visibilidad:'privado',estado:'Aprobado'}) && !eventoPublico({visibilidad:'publico',estado:'Pendiente'})"),'La vista previa descarta eventos privados y pendientes');
    const tarjetaG=contexto.tarjetaCatalogo(guardado,{guardados:true,acciones:'<button>Agregar</button>'});
    comprobar(tarjetaG.includes('data-g="favorito"')&&tarjetaG.includes('<button>Agregar</button>')&&tarjetaCat.includes('data-accion="favorito"'),'Controles de Guardados independientes del catálogo');


    ejecutar(fs.readFileSync(path.join(raiz,'public/js/comunidad.js'),'utf8'));
    const directorio=[{username:'Sofía',ciudad:'Carmelo',intereses:'Música, Cocina'},{username:'Leo',organizador:true}];
    const filtrarSocial=(q,f)=>contexto.filtrarPersonas(directorio,q,f,'Carmelo',['musica']);
    comprobar(filtrarSocial('sofia','ciudad').length===1 && !filtrarSocial('leo','ciudad').length,'Directorio por ciudad y sin tildes, con ciudad oculta');
    comprobar(filtrarSocial('','intereses').length===1 && filtrarSocial('','organizadores')[0].username==='Leo','Intereses públicos en común y filtro de organizadores');
    const planesSociales=[1,2,3,4,5,6,7].map(id=>({...guardado,id_evento:id,id_usuario:id,asistentes:id,cancelado:id===7,pasado:id===6}));
    const secciones=contexto.planesComunidad(planesSociales,new Set([1]),['musica'],'Carmelo','2026-11-20');
    const idsSecciones=Object.values(secciones).flat().map(e=>e.id_evento);
    comprobar(idsSecciones.length===5 && new Set(idsSecciones).size===5 && !idsSecciones.includes(7) && !idsSecciones.includes(6),'Inicio de Comunidad sin duplicados, cancelados ni finalizados');
    comprobar(secciones.siguiendo[0].id_evento===1 && secciones.populares[0].id_evento===5,'Publicaciones de seguidos y populares por participación');
    const locales=contexto.planesComunidad([{...guardado,ciudad:'Rosario',asistentes:22},guardado],new Set(),[],'Carmelo','2026-10-01');
    comprobar(locales.paraVos[0].ciudad==='Carmelo','Las recomendaciones priorizan la ciudad del perfil');


    ejecutar(fs.readFileSync(path.join(raiz,'public/js/pdf-imagen.js'),'utf8'));
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/entrada-pdf.js'),'utf8'));
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/entradas.js'),'utf8'));
    contexto.TextEncoder=TextEncoder;
    contexto.qrcode=require(path.join(raiz,'public/assets/qrcode.js'));
    const pase={...muestra,situacion:'hoy',token:'a'.repeat(48),inicio:1795298400,fin:1795302000,hora_fin:'20:00',nombre_lugar:'Cine, Sala 1',titulo:'Música; estreno\nPrueba'};
    const pases=[pase,{...pase,situacion:'proxima'},{...pase,situacion:'cancelada'},{...pase,situacion:'usada'},{...pase,situacion:'vencida'}];
    comprobar(contexto.filtrarEntradas(pases,'proximas','musica').length===2 && contexto.filtrarEntradas(pases,'hoy','cine').length===1,'Entradas habilitadas, buscador por lugar y tildes');
    comprobar(contexto.filtrarEntradas(pases,'historial','').length===3 && contexto.filtrarEntradas(pases,'usada','').length===1,'Historial de entradas y utilizadas');
    comprobar(contexto.cuentaEntrada(pase,pase.inicio-3600,pase.fecha).includes('1 h') && contexto.cuentaEntrada(pase,pase.inicio,pase.fecha)==='En curso','Cuenta regresiva y evento en curso');
    const calendario=contexto.calendarioEntrada(pase);
    comprobar(!calendario.includes(pase.token)&&calendario.includes('DTEND:')&&calendario.includes('Música\\; estreno\\nPrueba')&&calendario.includes('Cine\\, Sala 1'),'Calendario sin código privado, con caracteres escapados y fin');
    comprobar(contexto.matrizEntrada(pase.token).getModuleCount()>20,'Generación local del QR de entrada');

    ejecutar(fs.readFileSync(path.join(raiz,'public/js/control-acceso.js'),'utf8'));
    const asistentesQa=[{username:'José',participacion:'voy',entrada:8},{username:'Ana',participacion:'espera'},
        {username:'Luis',entrada:5,ingreso:'2026-11-15 19:00:00'},{username:'Pablo',entrada:6,ingreso:'2026-11-15 20:00:00'}];
    comprobar(contexto.filtrarPuerta(asistentesQa,'pendientes','jose','nombre').length===1,'Búsqueda de entradas sin validar y sin tildes');
    comprobar(contexto.filtrarPuerta(asistentesQa,'ingresos','','hora')[0].username==='Pablo','Orden por hora de ingreso');
    comprobar(contexto.filtrarPuerta(asistentesQa,'entradas','','nombre').length===3 && contexto.filtrarPuerta(asistentesQa,'anotados','','nombre').length===1,'Contadores independientes');
    comprobar(contexto.ocupacionPuerta(9,10).includes('90%') && contexto.ocupacionPuerta(10,10).includes('Cupo completo') && !contexto.ocupacionPuerta(1,null).includes('%'),'Cupo alto, completo y libre');
    comprobar(!contexto.filaPuerta({username:'<prueba>'}).includes('<prueba>'),'Escapar el nombre en puerta');
    comprobar(contexto.ocupacionPuerta('1', null).includes('1 entrada emitida'), 'Entrada única sin cupo');
    comprobar(contexto.ocupacionPuerta(2, 3).includes('1 disponible'), 'Último lugar disponible');
    const qrPuerta=contexto.matrizEntrada('a'.repeat(48)),lado=(qrPuerta.getModuleCount()+8)*6;
    const pixeles=new Uint8ClampedArray(lado*lado*4).fill(255);
    for(let y=24;y<lado-24;y++) for(let x=24;x<lado-24;x++) {
        if(qrPuerta.isDark(Math.floor(y/6)-4,Math.floor(x/6)-4)) pixeles.fill(0,(y*lado+x)*4,(y*lado+x)*4+3);
    }
    const lector={self:{postMessage:valor=>lector.resultado=valor},importScripts:()=>{},jsQR:require(path.join(raiz,'public/assets/jsqr/dist/jsQR.js'))};
    vm.runInNewContext(fs.readFileSync(path.join(raiz,'public/js/lector-qr.js'),'utf8'),lector);
    lector.self.onmessage({data:{width:lado,height:lado,data:pixeles}});
    comprobar(lector.resultado==='ivento:'+'a'.repeat(48),'El lector reconoce un QR real generado por Mis entradas');

    ejecutar(fs.readFileSync(path.join(raiz,'public/js/estadisticas-evento.js'),'utf8'));
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/informe-evento.js'),'utf8'));
    const informe={evento:{titulo:'=prueba, "cita"',fecha:'2026-12-31'},hoy:'2027-01-03',visitas:8,guardados:4,
        participacion:[{estado:'voy',cantidad:12}],entradas:{cantidad:4,validadas:3,gratis:1,importe:500},
        puntuaciones:{4:1,5:3},cupones:[],comentarios:[{texto:'dato-privado'}],
        actividad:{visitas:{'2026-07-01':3,'2027-01-02':5},emisiones:{'2026-12-29':4},
        ingresos:[{dia:'2026-12-31',hora:23,cantidad:2},{dia:'2027-01-01',hora:0,cantidad:1}]}};
    const rend=contexto.resumenEstadisticas(informe);
    comprobar(rend.porcentaje===75 && rend.anotados===12 && rend.promedio===4.75,'Asistencia según entradas y promedio ponderado');
    const semana=contexto.actividadEstadisticas(informe,7);
    comprobar(semana.principio==='2026-12-28' && semana.fechas.length===7 && semana.series.visitas.reduce((s,v)=>s+v.n,0)===5,'Semana inclusiva con días vacíos y cambio de año');
    comprobar(semana.series.ingresos[0].n===1 && semana.series.ingresos[23].n===2 && semana.series.ingresos.length===24,'Horas de puerta alrededor de medianoche');
    comprobar(contexto.actividadEstadisticas(informe,30).fechas.length===30 && contexto.actividadEstadisticas(informe,0).mensual,'30 días y agrupación mensual de períodos prolongados');
    comprobar(contexto.actividadEstadisticas(informe,0).series.visitas.reduce((s,v)=>s+v.n,0)===informe.visitas,'El gráfico completo conserva el total de visitas al agrupar por mes');
    const csv=contexto.csvEstadisticas(informe,rend,semana);
    comprobar(csv.includes("'=prueba") && csv.includes('""cita""') && !csv.includes('dato-privado') && !csv.includes('2026-07-01'),'CSV seguro, sin personas y con fechas filtradas');
    const informeVacio={...informe,puntuaciones:[],entradas:{cantidad:0,validadas:0},actividad:{visitas:[],emisiones:[],ingresos:[]}};
    const resumenVacio=contexto.resumenEstadisticas(informeVacio);
    comprobar(resumenVacio.porcentaje===null && resumenVacio.promedio===null && contexto.actividadEstadisticas(informeVacio,0).fechas.length===1,'Evento sin actividad no inventa porcentajes ni valoraciones');
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/cupones.js'),'utf8'));
    const promos=[{codigo:'FIESTA25',descuento:25,estado:'Activo',vence:'2027-01-01 12:00:00',usos:1,registrados:1,ahorro:112.62},{codigo:'SINUSO',estado:'Pausado',usos:0}];
    comprobar(contexto.filtrarCupones(promos,{codigo:'fies',estado:'Usados',descuento:'25',vence:'2027-01-01'}).length===1 && contexto.filtrarCupones(promos,{codigo:'',estado:'Pausado'})[0].codigo==='SINUSO','Búsqueda por código, estado, usos, descuento y vencimiento');
    comprobar(contexto.precioCupon(450.5,25)===337.88 && contexto.precioCupon(90,100)===0,'Vista previa del descuento y entrada gratuita');
    const dCupon={...informe,cupones:promos};
    const rCupon=contexto.resumenEstadisticas(dCupon);
    comprobar(rCupon.ahorro===112.62 && rCupon.anteriores===0 && contexto.csvEstadisticas(dCupon,rCupon,semana).includes('112.62'),'Descuentos de demostración registrados en el CSV');
    // El mapa tiene desplazamiento interno. El catálogo debe desplazarse con la página.
    const htmlMapa = contexto.interfazMapa();
    comprobar(html.includes('id="lista-catalogo"') && !html.includes('id="lista-eventos"'),
        'El catálogo no hereda el bloqueo del desplazamiento del mapa');
    comprobar(htmlMapa.includes('id="lista-eventos"') && htmlMapa.includes('aria-controls="lista-eventos"'),
        'El mapa conserva su panel desplazable y el control para plegarlo');
    const fMapa=doc.getElementById('filtros-eventos');
    fMapa.hidden=true;
    for(const k of ['categoria','fecha','precio','radio','orden']) fMapa.elements[k]=elemento();
    ejecutar('configurarFiltrosMapa()');
    doc.getElementById('abrir-filtros').listeners.click();
    comprobar(!fMapa.hidden && doc.getElementById('abrir-filtros').attributes['aria-expanded']==='true','Filtros accesibles en teléfono y PC');
    comprobar(['Todos','Hoy','Mañana','Este finde','Gratis','Cerca mío'].every(t=>contexto.interfazMapa().includes(t)),'Filtros rápidos del mapa');
    comprobar(contexto.fechaEnFiltro({fecha:'2026-12-31',fecha_fin:'2027-01-02'},'finde','2026-12-29'),'Fin de semana con evento de varios días y cambio de año');
    comprobar(contexto.fechaEnFiltro({fecha:'2027-01-01'},'manana','2026-12-31') && !contexto.fechaEnFiltro({fecha:'2027-01-01',cancelado:1},'manana','2026-12-31'),'Mañana y cancelaciones');
    const pines=[{id_evento:1,lat:-34,lng:-57},{id_evento:2,lat:-34,lng:-57.01},{id_evento:3,lat:-34,lng:-58},{lat:null,lng:null}];
    const proyectar=([lat,lng])=>({x:lng*100,y:lat*100});
    const grupos=contexto.agruparMapa(pines,proyectar,2);
    comprobar(grupos.length===2 && grupos[0].eventos.length===2 && grupos[0].centro[1]===-57.01,'Agrupar pines cercanos y conservar el centro del seleccionado');
    comprobar(contexto.agruparMapa(pines,([lat,lng])=>({x:lng*10000,y:lat*10000})).length===3,'Separar los pines al acercar');
    comprobar(pines.filter(e=>contexto.dentroDeZona(e,[-57.5,-35,-56,-33])).length===2,'Buscar solo dentro del área visible');
    const estilo={layers:[{id:'water'},{id:'highway_minor'},{id:'highway_name_other',type:'symbol','source-layer':'transportation_name',layout:{'text-field':['get','name'],'symbol-placement':'line'}}]};
    const noche=contexto.estiloIVento(structuredClone(estilo),true).layers;
    const dia=contexto.estiloIVento(estilo,false).layers;
    comprobar(noche[0].paint['fill-color']!==dia[0].paint['fill-color'] && noche[1].paint['line-color']!==dia[1].paint['line-color'],'Agua y calles de ambos temas');
    comprobar(noche[2].layout['text-field'][1][1]==='name:es','Prioridad de nombres en español');
    const trazar=puntos=>contexto.geometriaRecorridos([{puntos,color:'#7c3aed',vertices:true}]).features;
    const inicio=[-34.435,-57.43541],fin=[-34.43,-57.432];
    const centros=JSON.parse(fs.readFileSync(path.join(raiz,'public/data/centros-colonia.json'),'utf8'));
    comprobar(Object.values(centros).every(p=>contexto.dentroDeUruguay(p)),'Todos los centros locales están dentro del contorno');
    comprobar(contexto.dentroDeUruguay(inicio) && contexto.dentroDeUruguay(fin,inicio),'Pin y tramo válidos en Juan Lacaze');
    comprobar(!contexto.dentroDeUruguay([-31.39,-58.03]) && !contexto.dentroDeUruguay([-34.48,-57.43]),'Rechaza el exterior del país aun dentro del rectángulo');
    comprobar(!contexto.dentroDeUruguay([-34.47,-57.84],[-34.905,-56.19]),'No permite unir dos puntos válidos cruzando el río');
    comprobar(!trazar([]).length && trazar([inicio]).length===1 && trazar([inicio])[0].geometry.type==='Point','Al dibujar se ve el primer punto sin crear líneas incompletas');
    const trazado=trazar([inicio,fin]);
    comprobar(trazado.length===3 && JSON.stringify(trazado[0].geometry.coordinates)==='[[-57.43541,-34.435],[-57.432,-34.43]]' && inicio[0]===-34.435,'MapLibre recibe longitud y latitud sin invertir los puntos del formulario');
    const marco=contexto.marcoMapa('mapa-editor','Elegir ubicación');
    comprobar((marco.match(/<button type="button"/g)||[]).length===3 && marco.includes('OpenFreeMap'),'Los controles del mapa no envían la publicación');
    ejecutar("eventos=[{id_evento:1,titulo:'En curso',fecha:'2026-10-26',fecha_fin:'2026-10-30',hora:'10:00',pasado:false},{id_evento:2,titulo:'Futuro',fecha:'2026-11-10',hora:'10:00',pasado:false},{id_evento:3,titulo:'Terminado',fecha:'2026-10-24',fecha_fin:'2026-10-27',hora:'10:00',pasado:true}];filtro.fecha='semana';");
    comprobar(ejecutar('JSON.stringify(filtrarEventos().map(e=>e.id_evento))')==='[1]','Mapa incluye eventos en curso y excluye los que quedan fuera de la semana');

    let vista,lineas;
    const capa={addTo(){return this;},clearLayers(){lineas=[];},bindPopup(){}};
    contexto.L={polygon:()=>({addTo:()=>({bringToBack(){}})}),map:()=>({setView(centro,zoom){vista={centro,zoom};return this;},getCenter(){return {lat:vista.centro[0],lng:vista.centro[1]};},getZoom(){return vista.zoom;},on(){}}),
        tileLayer:()=>capa,layerGroup:()=>capa,polyline:(p,opts)=>{if(opts.interactive!==false)lineas.push(p);return capa;}};
    contexto.matchMedia=()=>({matches:true});
    contexto.ResizeObserver=class {observe(){}};
    doc.getElementById('mapa').replaceChildren=()=>{};
    ejecutar('sesion.cortesPublicos=false;sesion.centroMapa=[-33.9968,-58.2836];iniciarMapa();');
    comprobar(lineas.length===0 && doc.getElementById('creditos-mapa').hidden,'El respaldo sin WebGL no crea cortes ni requiere sus datos');
    comprobar(vista.centro===ejecutar('sesion.centroMapa') && vista.zoom===14,'El respaldo abre en el centro recibido de la API y conserva el zoom');
    ejecutar('sesion.cortesPublicos=true;sesion.cortes=[{recorrido:"[[1,2],[3,4]]"}];dibujarRecorridos()');
    comprobar(lineas.length===1,'La capa de cortes sigue disponible al habilitarse');
    let solicitudes=0,resolver;
    contexto.fetch=()=>{solicitudes++;return new Promise(r=>resolver=r);};
    ejecutar('eventoActual={id_evento:42};');
    const form=elemento(),boton={disabled:false};
    Object.assign(form,{dataset:{form:'cupon'},valores:{codigo:'QA',descuento:'20'},resets:0,closest(){return this;},querySelector(){return boton;},reset(){this.resets++;}});
    const evento={target:form,preventDefault(){}};
    const primero=manejadores.submit(evento);
    // Ambos submits llegan antes de que el servidor termine: doble clic o dos Enter.
    const segundo=manejadores.submit(evento);
    comprobar(solicitudes===1,'Dos envíos simultáneos generan una sola petición');
    comprobar(boton.disabled,'Botón bloqueado durante el guardado');
    resolver({ok:true,json:async()=>({ok:true})});
    if(solicitudes>1) { // Evitar esperar una promesa antigua si se prueba la versión defectuosa.
        await segundo;
    } else await Promise.all([primero,segundo]);
    comprobar(!boton.disabled && form.resets===1,'El guardado exitoso desbloquea y limpia una sola vez');
    contexto.fetch=async()=>({ok:false,json:async()=>({error:'Error de prueba'})});
    await manejadores.submit(evento);
    comprobar(!boton.disabled && form.resets===1 && form.valores.codigo==='QA','Un error permite reintentar y conserva lo escrito');
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/campos-acceso.js'),'utf8'));
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/acceso.js'),'utf8'));
    const validarAcceso=contexto.mensajeCampoAcceso;
    comprobar(validarAcceso('usuario','   ') && validarAcceso('email','error@') && !validarAcceso('email','a@ejemplo.com'),'Nombre y correo en el registro');
    comprobar(validarAcceso('contrasena','corta','',true) && !validarAcceso('contrasena','corta','',false),'Requisitos nuevos solo en registro');
    comprobar(validarAcceso('confirmar','abc','abcd') && !validarAcceso('confirmar','abc','abc'),'Coincidencia exacta de contraseña');
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/seguridad.js'),'utf8'));
    comprobar(contexto.requisitosClave('').nivel===0 && contexto.requisitosClave('abc').nivel===1,'Indicador de contraseña vacía e incompleta');
    comprobar(!contexto.requisitosClave('Minusculas').reglas.every(Boolean) && contexto.requisitosClave('Ejemplo7').reglas.every(Boolean),'Requisitos del formulario de seguridad');
    comprobar(!contexto.requisitosClave('Á'.repeat(37)+'Aa3').reglas[3],'Límite de bytes de la contraseña');
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/avisos.js'),'utf8'));
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/notificaciones.js'),'utf8'));
    contexto.contadorAvisos(3);
    comprobar(doc.getElementById('contador-avisos').textContent===3 && !doc.getElementById('contador-avisos').classList.contains('hidden'),'Contador conserva los avisos que faltan leer');
    contexto.contadorAvisos(0);
    comprobar(contexto.grupoAviso('2026-12-27','2026-12-28')==='Ayer' && contexto.grupoAviso('2026-12-26','2026-12-28')==='Anteriores','Lunes agrupa el domingo como ayer');
    comprobar(contexto.grupoAviso('2026-12-28','2026-12-31')==='Esta semana','Semana de avisos empieza en lunes');
    comprobar(contexto.accionAviso({clase:'comentarios',id_evento:9,comentario:15})[1].endsWith('id=9#comentario-15'),'Enlace al comentario exacto');
    comprobar(contexto.accionAviso({clase:'entrada',id_evento:10})[1].endsWith('entradas&id=10'),'Enlace a la entrada');
    comprobar(contexto.accionAviso({clase:'seguidores',actor:6})[1].endsWith('usuario&id=6'),'Enlace al seguidor');
    comprobar(contexto.accionAviso({clase:'entrada',id_evento:10,qr_disponible:0})[0]==='Ver entrada' && contexto.accionAviso({clase:'entrada',id_evento:10,qr_disponible:1})[0]==='Mostrar QR','Acción según vigencia del pase');
    comprobar(contexto.accionAviso({clase:'seguridad'})[1].endsWith('seguridad#actividad'),'Avisos de seguridad abren el historial');
    comprobar(contexto.accionAviso({clase:'inaccesible'})===null,'Aviso sin acceso no abre enlaces');
    comprobar(contexto.fechaAviso({fecha:'2026-12-28 13:05:00',instante:100},'2026-12-28',400)==='Hace 5 minutos','Fecha relativa');
    comprobar(doc.getElementById('contador-avisos').classList.contains('hidden'),'Contador se oculta cuando no quedan avisos');
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/moderacion.js'),'utf8'));
    {
        contexto.history={replaceState(){}};
        const reporte={id:1,tipo:'evento',destino:42,motivo:'<Prueba>',username:'QA',instante:1770000000,estado:'resuelto',referencia:'Feria'};
        const resultados={reportes:[reporte],totales:{resuelto:1,abierto:0,revisando:0,descartado:0},total:1,pagina:1,paginas:1};
        contexto.fetch=async()=>({ok:true,json:async()=>resultados});
        await ejecutar('moderacion()');
        const panel=contexto.panelRevision({reporte,vista:{titulo:'Feria',estado:'Aprobado',id_evento:42},historial:[]});
        comprobar(panel.includes('value="resuelto" selected'),'Moderación conserva el estado resuelto al abrir el formulario');
        comprobar(panel.includes('name="ocultar"') && panel.includes('&lt;Prueba&gt;') && !panel.includes('<Prueba>'),'Ocultar solo cuando corresponde y escapar el motivo');
        comprobar(contexto.vistaReporte({...reporte,tipo:'foto'},{titulo:'Feria',visible:0}).includes('accion=foto-reporte'),'Las fotos se consultan por reporte');
        comprobar(contexto.vistaReporte({...reporte,tipo:'comentario'},{texto:'<texto>',titulo:'Feria',id_evento:42}).includes('&lt;texto&gt;'),'Comentario escapado en la vista previa');
        comprobar(!contexto.panelRevision({reporte:{...reporte,tipo:'usuario'},vista:{titulo:'Usuario'},historial:[]}).includes('name="ocultar"'),'Los perfiles no ofrecen ocultar contenido');
        comprobar(contexto.panelRevision({reporte,vista:null,historial:[{anterior:'abierto',estado:'resuelto',administrador:'QA',motivo:'Verificado'}]}).includes('Verificado'),'Historial disponible si el contenido ya no existe');
        comprobar(contexto.resumenReportes({...resultados,paginas:2},{}).includes('Página siguiente'),'Navegación por páginas');
        let consultaReportes;
        contexto.fetch=async url=>{consultaReportes=url;return {ok:true,json:async()=>({...resultados,reportes:[],total:0})};};
        await ejecutar("parametros.set('pendientes','1');moderacion()");
        comprobar(consultaReportes.includes('pendientes=1') && doc.getElementById('app-contenido').innerHTML.includes('Ver todos los reportes'),'El panel permite consultar reportes pendientes y volver al listado completo');
        ejecutar("parametros.delete('pendientes')");
    }
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/borrador-evento.js'),'utf8'));
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/publicaciones.js'),'utf8'));
    comprobar(ejecutar("claveNuevaPublicacion('4')==='nueva' && claveNuevaPublicacion('nueva-'+'a'.repeat(24)).length===30"),'Separación de borradores nuevos y ediciones');
    ejecutar("const pruebasPub=[{id_evento:4,estado:'Aprobado',titulo:'Música',fecha:'2027-05-01',fecha_fin:'2027-05-03',hora:'09:00',ciudad:'Carmelo',categoria:'Festival',propia:true},{id_evento:7,estado:'Pendiente',fecha:'2027-06-01',hora:'12:00',propia:false}]");
    comprobar(ejecutar("filtrarPublicaciones(pruebasPub,{q:'musica',ciudad:'Carmelo',fecha:'2027-05-02',categoria:'Festival',autoria:'propias'})[0].id_evento===4"),'Filtrar sin tildes durante un evento de varios días');
    comprobar(ejecutar("filtrarPublicaciones(pruebasPub,{autoria:'equipo',estado:'pendientes'}).length===1 && filtrarPublicaciones(pruebasPub,{orden:'recientes'})[0].id_evento===7"),'Colaboraciones, estados y orden');
    comprobar(ejecutar("estadoPublicacion({cancelado:true,pasado:true})==='canceladas' && estadoPublicacion({estado:'Rechazado',pasado:true})==='rechazadas' && estadoPublicacion({estado:'Aprobado',pasado:true})==='finalizadas'"),'Prioridad del estado de publicación');
    comprobar(ejecutar("!tarjetaPublicacion({...pruebasPub[0],estado:'Rechazado',rechazo:'<texto>'}).includes('<texto>')"),'Escapar motivos de rechazo');
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/crear-evento.js'),'utf8'));
    {
        const incrustado=contexto.mapaIncrustado;
        let conectarEditor,tocar,arrastrar,editable,ubicado,permitirZoom,puntos;
        const baseEditor={
            clic:fn=>tocar=fn,dobleClic:activo=>permitirZoom=activo,
            recorridos:lineas=>puntos=lineas[0].puntos,
            pinMovil(p,fn){
                ubicado=p;arrastrar=fn;
                return {ubicar:q=>ubicado=q,editable:v=>editable=v};
            }
        };
        contexto.mapaIncrustado=(id,centro,zoom,conectar)=>{conectarEditor=conectar;conectar(baseEditor);};
        const campos={latitud:{},longitud:{},ciudad:elemento()};
        contexto.prepararMapaEditor({elements:campos,actualizar(){}},{lat:null,lng:null});
        comprobar(!campos.latitud.value && !campos.longitud.value,'El centro inicial no se guarda como ubicación elegida');
        tocar(inicio);
        comprobar(campos.latitud.value==='-34.4350000' && campos.longitud.value==='-57.4354100','El pin escribe los campos de ubicación en el orden correcto');
        arrastrar(fin);
        arrastrar([-34.6,-58.38]);
        comprobar(ubicado===fin && campos.longitud.value==='-57.4320000','Arrastrar fuera del país devuelve el pin al lugar anterior');
        const pulsar=id=>doc.getElementById(id).listeners.click();
        pulsar('modo-recorrido');
        tocar(inicio);tocar(fin);
        comprobar(!editable && !permitirZoom && puntos.length===2 && campos.latitud.value==='-34.4300000','El recorrido no desplaza el pin ni activa zoom con doble clic');
        conectarEditor(baseEditor);
        comprobar(ubicado===fin && puntos.length===2 && !editable,'Un cambio de motor mantiene el pin arrastrado, el modo y el recorrido');
        pulsar('deshacer-recorrido');
        comprobar(puntos.length===1,'Deshacer conserva el primer vértice');
        pulsar('borrar-recorrido');pulsar('modo-ubicacion');
        comprobar(!puntos.length && editable && permitirZoom && doc.getElementById('deshacer-recorrido').disabled,'Limpiar y volver a ubicación recupera el arrastre sin perder el pin');
        contexto.mapaIncrustado=incrustado;
    }
    comprobar(ejecutar("JSON.stringify(ultimaPublicacion('2027-01-30','22:00','2027-01-31','01:00','mensual'))")==='{"inicio":"2027-04-30","fin":"2027-05-01"}','Serie mensual conserva la duración al cruzar un fin de mes');
    comprobar(ejecutar("JSON.stringify(ultimaPublicacion('2026-12-20','18:00','','','semanal'))")==='{"inicio":"2027-01-10","fin":""}','Serie semanal cruza el año sin inventar fecha de fin');
    const mapa=vm.createContext({document:{...doc,body:{dataset:{pagina:'mapa'}}},location:contexto.location,URLSearchParams,URL});
    vm.runInContext(categorias+'\n'+sinArranque+'\n'+modulosMapa,mapa);
    doc.getElementById('form-evento').elements.imagen=elemento();
    contexto.fetch=async()=>({ok:true,json:async()=>centros});
    ejecutar("sesion.ciudades=['Juan Lacaze'];sesion.fecha_maxima='2027-10-28';prepararEtapas=prepararMapaEditor=prepararCalles=()=>{};");
    for(const activo of [false,true]){
        const vistaActual=()=>doc.getElementById('app-contenido').innerHTML;
        ejecutar("sesion.cortesPublicos="+activo+";sesion.usuario.rol='Organizador';");
        await ejecutar('formularioEvento()');
        const formulario=vistaActual();
        comprobar(formulario.includes('Agregar indicaciones') && !/name="direccion"[^>]*required/.test(formulario) && formulario.indexOf('id="mapa-editor"')<formulario.indexOf('name="direccion"'),'Indicaciones opcionales debajo del mapa');
        comprobar(formulario.includes('id="tarjeta-previa"') && formulario.includes('id="revision"') && formulario.includes('id="abrir-previa"'),'Disponibilidad de la vista previa y de la revisión final');
        comprobar(vistaActual().includes('name="solicita_corte"')===activo && vistaActual().includes('id="modo-recorrido"'),'El creador conserva recorridos con cortes activos='+activo);
        mapa.cortesActivos=activo;
        vm.runInContext(`{
            sesion={categorias:[],cortesPublicos:cortesActivos};
            contenido.innerHTML=interfazMapa();
        }`,mapa);
        comprobar(vistaActual().includes('data-capa="cortes"')===activo,'Leyenda del mapa con cortes activos='+activo);
    }
    vm.runInContext(`
        sesion={hoy:'2026-10-28',ciudadPerfil:'Carmelo'};
        eventos=['Rosario','Carmelo','','Carmelo'].map((ciudad,i)=>({
            ciudad,id_evento:i+1,fecha:'2026-11-0'+(i+1),hora:'18:00',pasado:false,
            titulo:'Evento '+i,categoria:'Música',precio_uyu:30-i*10
        }));
    `,mapa);
    function tarjetasMapa(cambios='') {
        vm.runInContext(cambios+';actualizarExploracion();',mapa);
        const lista=doc.getElementById('lista-eventos').innerHTML;
        return Array.from(lista.matchAll(/ruta=evento&id=(\d+)/g),m=>m[1]).join(',');
    }
    comprobar(tarjetasMapa()==='2,4,1,3','Tarjetas de la ciudad primero, sin perder eventos de otra ciudad o sin ciudad');
    comprobar(tarjetasMapa("filtro.orden='precio'")==='4,2,3,1','El precio ordena cada grupo de tarjetas');
    comprobar(tarjetasMapa("filtro.precio='pago'")==='2,3,1','Se respeta el filtro antes de priorizar las tarjetas');
    comprobar(tarjetasMapa("filtro.precio='todos';filtro.orden='fecha';sesion.ciudadPerfil=null")==='1,2,3,4','Sin ciudad se mantiene el orden general por fecha');
    comprobar(tarjetasMapa("filtro.texto='carmelo'")==='2,4','El buscador incluye la ciudad del evento');
    comprobar(tarjetasMapa("filtro.texto='';ocultas.add('musica')")==='','Ocultar una capa también quita sus tarjetas');
    comprobar(tarjetasMapa("ocultas.clear();grupoActivo=[1,3]")==='1,3','Lista de eventos que comparten un punto');
    comprobar(tarjetasMapa("grupoActivo=null;filtro.precio='gratis'")==='4','Acceso rápido a eventos gratuitos');
    vm.runInContext("filtro.precio='todos'",mapa);
    for (const compacta of [true,false]) {
        const seccion=compacta?'Mapa':'Eventos';
        const render=ciudad=>vm.runInContext(`${compacta?'tarjetaMapa':'tarjeta'}({...eventos[0],nombre_lugar:'Plaza Mayor',ciudad:${JSON.stringify(ciudad)}})`,mapa);
        const conCiudad=render('Colonia del Sacramento');
        comprobar(conCiudad.includes('Colonia del Sacramento') && conCiudad.includes('Plaza Mayor'),seccion+': la tarjeta muestra ciudad y lugar');
        comprobar(render('<Centro>').includes('&lt;Centro&gt;'),seccion+': la ciudad se muestra como texto');
        comprobar(render(null).includes('Plaza Mayor') && !render(null).includes('null'),seccion+': sin ciudad se conserva el lugar');
        comprobar(vm.runInContext(`${compacta?'tarjetaMapa':'tarjeta'}({...eventos[0],ciudad:'',ciudad_tarjeta:'Juan Lacaze (aprox.)'})`,mapa).includes('Juan Lacaze (aprox.)'),seccion+': indica cuando la ciudad es aproximada');
    }
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/estadisticas-perfil.js'),'utf8'));
    const logros={puntos:115,nivel:2,asistencias:4,creados:1,fotos:1,valores:{asistencias:20,creados:30,fotos:5},
        insignias:['Organizador'],metas:[{nombre:'Organizador',actual:1,objetivo:1,requisito:'1 evento aprobado'},
            {nombre:'Explorador local',actual:4,objetivo:5,requisito:'5 asistencias'}]};
    const stats=propio=>contexto.estadisticasPerfil({perfil:{propio},vistos:9,fotosDisponibles:0,logros});
    comprobar((stats(true).match(/aria-expanded="false"/g)||[]).length===4 && stats(true).includes('Eventos vistos'),'Cuatro controles de actividad en el perfil');
    comprobar(!stats(false).includes('vistos') && stats(false).includes('Asistencias'),'Sin historial en perfiles ajenos');
    const insignias=contexto.detalleLogros('insignias',logros);
    comprobar(insignias.includes('Conseguida') && insignias.includes('4 / 5'),'Progreso de las insignias');
    const puntos=contexto.detalleLogros('puntos',logros);
    comprobar(puntos.includes('80 pts') && puntos.includes('115 puntos') && puntos.includes('85 puntos para el nivel 3'),'Desglose de puntos y nivel');
    const item={id_evento:4,titulo:'<Evento>',ciudad:'Carmelo',fecha:'2026-10-05',imagen:'javascript:alert(1)',descripcion:'<Foto>'};
    const vistos=contexto.listadoActividad('vistos',true,{items:[item],hayMas:true},2);
    comprobar(vistos.includes('05/10/2026') && vistos.includes('Carmelo') && vistos.includes('ruta=evento&id=4') && !vistos.includes('<Evento>'),'Historial con fecha, ciudad y vínculo seguro');
    comprobar(vistos.includes('data-pagina-actividad="1"') && vistos.includes('data-pagina-actividad="3"'),'Historial paginado');
    const galeria=contexto.listadoActividad('fotos',false,{items:[item]},1);
    comprobar(!galeria.includes('javascript:') && !galeria.includes('<Foto>') && galeria.includes('data-foto-perfil="0"'),'Galería con fotos ampliables y texto seguro');
    comprobar(contexto.listadoActividad('fotos',true,{items:[]},1).includes('Explorar eventos'),'Galería vacía con acceso a eventos');
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/secciones-perfil.js'),'utf8'));
    const planes=[{id:1,pasado:true,participacion:'interesa'},{id:2,pasado:true,asistencia:true},
        {id:3,participacion:'espera'},{id:4,participacion:'voy'},{id:5,participacion:'interesa'}];
    const agenda=contexto.agruparAgenda(planes);
    comprobar(agenda.pasados.map(e=>e.id).join(',')==='2,1' && planes[0].id===1,'Los planes pasados aparecen del más reciente al más antiguo');
    comprobar(agenda.proximos.map(e=>e.id).join(',')==='3,4' && agenda.intereses.length===1,'La agenda mantiene las esperas y separa los intereses');
    const plan={id_evento:2,fecha:'2026-10-02',hora:'15:00',titulo:'<Plan>',ciudad_tarjeta:'Carmelo',participacion:'voy',pasado:true};
    comprobar(contexto.filaAgenda(plan).includes('Marcaste «Voy»') && contexto.filaAgenda({...plan,asistencia:true}).includes('Asistí'),'Distinguir intención y asistencia confirmada');
    comprobar(contexto.filaAgenda({...plan,cancelado:1}).includes('Cancelado') && contexto.filaAgenda(plan).includes('&lt;Plan&gt;'),'Cancelaciones y títulos seguros en la agenda');
    const gustos=contexto.opcionesIntereses(' Música, Fotografía, música',[{nombre:'Música'},{nombre:'Cine'}]);
    comprobar(gustos.length===3 && gustos[1].nombre==='Fotografía' && gustos[1].marcado && !gustos[2].marcado,'Preservar intereses anteriores y evitar duplicados');
    comprobar(!contexto.interesesPerfil({propio:false,intereses:''}) && contexto.interesesPerfil({propio:true,intereses:''}).includes('Elegir intereses'),'Intereses vacíos según quién ve el perfil');
    for (const intereses of ['', 'Música, Teatro']) {
        const seccion=contexto.interesesPerfil({propio:true,intereses});
        comprobar((seccion.match(/<button/g)||[]).length===1 && seccion.includes('id="perfil-intereses"'),'Un solo control para editar intereses');
    }
    comprobar(!contexto.creadosPerfil({propio:true,rol:'Usuario'},[]) && contexto.creadosPerfil({propio:true,rol:'Organizador'},[]).includes('crear-evento'),'Mostrar creación según rol');
    comprobar(contexto.creadosPerfil({propio:false,rol:'Administrador'},[plan]).includes('Eventos creados (1)') && !contexto.creadosPerfil({propio:false,rol:'Administrador'},[plan]).includes('crear-evento'),'Eventos de otros usuarios sin controles de creación');
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/configuracion-perfil.js'),'utf8'));
    const restringido={perfil:{propio:false},logros:{}};
    comprobar(!contexto.estadisticasPerfil(restringido) && !contexto.insigniasPerfil(restringido) && !contexto.interesesPerfil(restringido.perfil),'Un perfil sin estadísticas públicas no deja controles vacíos');
    const parcial=contexto.estadisticasPerfil({...restringido,logros:{nivel:2,puntos:105}});
    comprobar(parcial.includes('Puntos') && !/Asistencias|Fotos|Insignias/.test(parcial),'Solo se muestran las estadísticas permitidas');
    comprobar(!contexto.nivelPerfil({nivel:2}).includes('#perfil-insignias') && !contexto.nivelPerfil({}),'No enlazar insignias ocultas');
    comprobar(!contexto.detalleLogros('puntos',{puntos:105,nivel:2}).includes('Asistencias'),'Los puntos públicos no incluyen desglose privado');
    comprobar(contexto.imagenSegura('index.php?ruta=api&accion=foto-evento&id=5').includes('&amp;') && !contexto.imagenSegura('index.php?ruta=api&accion=foto-evento&id=5&otra=1'),'Aceptar únicamente la ruta de fotos con identificador válido');
    const opciones=ejecutar('opcionesCuenta(ajustesPrivacidad,{ciudad:true})');
    comprobar((opciones.match(/role="switch"/g)||[]).length===8 && (opciones.match(/checked/g)||[]).length===1,'Ocho opciones con estado independiente');
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/detalle-evento.js'),'utf8'));
    const accion=datos=>contexto.accionPrincipal({...muestra,...datos});
    comprobar(accion({}).includes('Voy a asistir') && accion({precio_uyu:200}).includes('Obtener entrada'),'Acción según precio');
    comprobar(accion({tiene_entrada:true}).includes('Ver mi entrada') && accion({entradas_agotadas:true,precio_uyu:10}).includes('agotadas'),'Entradas existentes y agotadas');
    comprobar(accion({asistentes:3,cupo:3}).includes('Unirme a la espera') && accion({participacion:'espera'}).includes('En lista de espera'),'Cupos y espera');
    const anotado=contexto.accionesDetalle({...muestra,participacion:'voy'});
    comprobar(anotado.includes('ubicacion-evento') && (anotado.match(/acceso-evento/g)||[]).length===1,'Acciones distintas una vez anotado');
    comprobar(!contexto.descripcionDetalle({...muestra,fecha_fin:muestra.fecha}).includes('2026-11-21'),'Fechas locales en la descripción');
    comprobar(accion({en_curso:true,puede_confirmar:true}).includes('Confirmar asistencia') && !accion({en_curso:true,puede_confirmar:false}).includes('Confirmar asistencia'),'Ubicación solo durante el plazo');
    comprobar(accion({pasado:true}).includes('Valorar evento') && accion({pasado:true,cancelado:1}).includes('Ver otros eventos') && !accion({estado:'Pendiente'}),'Estados inactivos');
    comprobar(!contexto.accesoDetalle({...muestra,pasado:true}).includes('data-form="entrada"') && contexto.accesoDetalle({...muestra,precio_uyu:230}).includes('ningún cobro'),'Entradas de demostración solo para eventos activos');
    comprobar(contexto.portadaDetalle(muestra).includes('&lt;Ensayo&gt;') && contexto.resumenDetalle(muestra).includes('Carmelo'),'Portada y resumen con localidad');
    const nota=(valoracion,valoraciones)=>contexto.resumenDetalle({...muestra,valoracion,valoraciones});
    comprobar(nota(5,1).includes('5.0 (1)') && nota(5,1).includes('width:100%'),'Cinco estrellas y un voto en el resumen');
    comprobar(nota(4.5,2).includes('width:90%') && nota(4.5,2).includes('data-destino="valoraciones"'),'Relleno parcial y acceso a valoraciones');
    comprobar(nota(null,0).includes('Sin votos') && nota(null,0).includes('width:0%'),'Estrellas vacías sin valoraciones');
    comprobar(!contexto.ubicacionDetalle(muestra).includes('waze.com') && contexto.ubicacionDetalle({...muestra,lat:-34,lng:-57}).includes('waze.com'),'Enlaces de ubicación según coordenadas');
    comprobar(!contexto.ubicacionDetalle(muestra).includes('mapa-detalle') && contexto.ubicacionDetalle({...muestra,lat:-34,lng:-57}).includes('mapa-detalle-centrar'),'El mapa y su control de recentrado solo se muestran si hay coordenadas');
    comprobar(!contexto.gestionDetalle(muestra),'Sin herramientas para visitantes');
    ejecutar('sesion.usuario={id:7,admin:false}');
    const gestion=contexto.gestionDetalle({...muestra,gestionar:true,id_usuario:8,permisos:['acceso']});
    comprobar(gestion.includes('control-acceso') && !gestion.includes('cancelar') && !gestion.includes('editar-evento') && !gestion.includes('cupones') && !gestion.includes('estadisticas') && !gestion.includes('colaboradores'),'Permisos del colaborador');
    const panel=contexto.comunidadDetalle({evento:{...muestra,valoraciones:4,valoracion:4.5},puntuaciones:{4:2,5:2},comentarios:[],fotos:[]},'fotos');
    comprobar(panel.includes('width:50%') && panel.includes('aria-controls="fotos" aria-pressed="true"') && (panel.match(/data-accion="valorar"/g)||[]).length===5,'Galería y distribución de estrellas');
    comprobar(!contexto.sugerenciasDetalle([]).includes('iv-discovery-card') && contexto.sugerenciasDetalle([muestra]).includes('iv-discovery-card'),'Sugerencias con los datos disponibles');
    for (const script of ['foto-perfil','editar-perfil']) ejecutar(fs.readFileSync(path.join(raiz,'public/js/'+script+'.js'),'utf8'));
    comprobar(ejecutar("buscarCiudadesPerfil(['Ombúes de Lavalle','Carmelo'],' OMBUES ').join()")==='Ombúes de Lavalle','Buscar ciudad sin tilde');
    comprobar(ejecutar("buscarCiudadesPerfil(['Rosario'],'Salto').length")===0,'Sin sugerencias fuera del catálogo');
    comprobar(ejecutar('encuadrePerfil(1600,800,768,0,1,500,80).x===384 && encuadrePerfil(1600,800,768,0,1,10,80).y===0'),'Recorte horizontal sin márgenes vacíos');
    comprobar(ejecutar('encuadrePerfil(1600,800,768,1,1,-500,-600).x===0 && encuadrePerfil(1600,800,768,1,1,80,-600).y===-384'),'Giro intercambia límites');
    comprobar(ejecutar('encuadrePerfil(800,800,768,0,2,300,50).x===300'),'Zoom permite desplazar la imagen');

    const filtrarInicio=(texto)=>contexto.filtrosEnlaceCatalogo(new URLSearchParams(texto),{categorias:[{nombre:'Música'}],ciudades:['Juan Lacaze']});
    const desdeInicio=filtrarInicio('fecha=finde&precio=gratis&categoria=Música&grupo=cerca&ciudad=Juan+Lacaze&texto=+Río+');
    comprobar(desdeInicio.categoria==='Música' && desdeInicio.grupo==='cerca' && desdeInicio.ciudad==='Juan Lacaze' && desdeInicio.texto==='Río','Búsqueda y categoría de Inicio respetan la localidad');
    comprobar(desdeInicio.fecha==='finde' && desdeInicio.precio==='gratis' && desdeInicio.periodo==='proximos','Atajos a fechas y precios de Inicio');
    const invalidoInicio=filtrarInicio('fecha=desconocida&precio=0&categoria=invalida&ciudad=Salto&grupo=cerca&lat=35&lng=-40');
    comprobar(invalidoInicio.grupo==='todos' && !invalidoInicio.categoria && invalidoInicio.fecha==='todas' && !('lat' in invalidoInicio),'Ignorar parámetros de ubicación y filtros desconocidos');
    const destacadoInicio=contexto.destacadosCatalogo([{...muestra,favorito:true}],true);
    comprobar(destacadoInicio.includes('Recomendados para vos') && destacadoInicio.includes('aria-pressed="true"') && destacadoInicio.includes('Quitar de guardados &lt;Ensayo&gt;'),'Destacados con botón para guardar y texto seguro');
    ejecutar(fs.readFileSync(path.join(raiz,'public/js/equipo.js'),'utf8'));
    const integrante = {
        id_usuario: 22, username: 'Inés', estado: 'activo',
        rol: 'Analista', permisos: ['estadisticas']
    };
    const tarjeta = contexto.tarjetaEquipo(integrante, {estadisticas: 'Ver informes'});
    comprobar(tarjeta.includes('Ver informes') && tarjeta.includes('1 permiso'), 'Permisos del integrante');
    const filtro = {estado: 'activo', rol: 'Analista', nombre: 'ines'};
    comprobar(contexto.filtrarEquipo([integrante], filtro).length === 1, 'Filtrar el equipo sin tildes');
    if(fallos.length)throw Error(fallos.join('\n'));
    return `${cantidad} comprobaciones de JavaScript correctas.`;
}
module.exports=revisarFrontend;
if(require.main===module)revisarFrontend().then(console.log).catch(e=>{console.error(e);process.exitCode=1;});
