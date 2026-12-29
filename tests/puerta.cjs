// Prueba local del ciclo de cámara con una cámara simulada. No solicita permisos reales.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

async function prueba() {
    const elementos=new Map(),eventos={};
    const registrar=(evento,fn)=>{eventos[evento]=fn;};
    function el(key) {
        if (!elementos.has(key)) elementos.set(key,{
            hidden:false,parentElement:{},dataset:{},setAttribute(){},querySelector:el,
            scrollIntoView(){},focus(){},select(){},reset(){},elements:{token:{select(){},focus(){}}}
        });
        return elementos.get(key);
    }
    const panel={querySelector:el,addEventListener:registrar,showModal(){this.open=true;},close(){this.open=false;eventos.close();}};
    const video=el('video');
    Object.assign(video,{readyState:4,videoWidth:1280,videoHeight:720,play:async()=>{}});
    const ctx={drawImage(){},getImageData(){return {width:700,height:700,data:new Uint8ClampedArray(4)};}};
    const documento={hidden:false,createElement:()=>({getContext:()=>ctx}),addEventListener:registrar};
    let trabajador,paradas=0,liberaciones=0;
    const track={stop(){paradas++;}};
    const stream={getVideoTracks:()=>[track],getTracks:()=>[track]};
    const navegador={mediaDevices:{getUserMedia:async()=>stream},
        wakeLock:{request:async()=>({addEventListener(){},release:async()=>{liberaciones++;}})}};
    const lecturas=[];
    class Worker {
        constructor(){trabajador=this;}
        terminate(){this.terminado=true;}
        postMessage({width,height}){assert.equal(width,700);assert.equal(height,700);}
    }
    const entorno={navigator:navegador,document:documento,Worker,window:{isSecureContext:true,Worker,addEventListener:registrar},
        icono:()=>'',seguro:String,fechaBonita:()=>'',clearTimeout,setTimeout,
        api:async(accion,id,datos)=>{
            assert.equal(accion,'validar-entrada');
            assert.equal(id,1);
            lecturas.push(datos.token);
            return {titular:{username:'Prueba',ingreso:'2027-01-01 18:00:00'}};
        }};
    vm.runInNewContext(fs.readFileSync(require.resolve('../public/js/control-acceso.js'),'utf8'),entorno);
    const puerta=entorno.prepararPuerta(panel,1,()=>{});
    const camara=el('#camara-puerta'),resultado=el('#resultado-puerta'),manual=el('#codigo-puerta');
    const paso=()=>new Promise(resolve=>setImmediate(resolve));
    puerta.abrir();
    camara.onclick();await paso();
    const qr='ivento:'+'a'.repeat(48);
    trabajador.onmessage({data:qr});
    trabajador.onmessage({data:qr});
    await paso();
    assert.deepEqual(lecturas,[qr]);
    assert.equal(resultado.dataset.tono,'resuelto');
    camara.onclick();
    trabajador.onmessage({data:'QR ajeno a iVento'});
    assert.equal(resultado.dataset.tono,'rechazada');
    assert.equal(lecturas.length,1);
    const pantalla=el('#pantalla-puerta');
    pantalla.checked=true;pantalla.onchange();await paso();
    documento.hidden=true;eventos.visibilitychange();
    assert.equal(paradas,1);
    assert.equal(liberaciones,1);
    assert.ok(trabajador.terminado);
    documento.hidden=false;
    navegador.mediaDevices.getUserMedia=async()=>{throw {name:'NotAllowedError'};};
    camara.onclick();await paso();
    assert.equal(manual.hidden,false);
    assert.match(resultado.innerHTML,/permiso/);
    let conceder;
    navegador.mediaDevices.getUserMedia=()=>new Promise(resolve=>{conceder=resolve;});
    camara.onclick();panel.close();conceder(stream);await paso();
    assert.equal(paradas,2);
    assert.equal(video.srcObject,null);
    puerta.abrir();
    puerta.resumen({titulo:'Prueba',estado:'Aprobado',cancelado:true},[],0);
    assert.ok(camara.disabled && manual.elements.token.disabled);
    console.log('Modo puerta correcto con cámara simulada, pausa, permisos, cierre y bloqueo de pantalla.');
}
prueba().catch(error=>{console.error(error);process.exitCode=1;});
