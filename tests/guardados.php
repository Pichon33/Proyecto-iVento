<?php
// Pruebas con datos propios en una única transacción que siempre se revierte.
if (PHP_SAPI!=='cli') { http_response_code(404); exit; }
require __DIR__.'/../src/models/eventos.php';
require __DIR__.'/../src/models/guardados.php';
function comprobarGuardados(bool $bien,string $nombre): void {
    if (!$bien) { throw new LogicException($nombre); }
    echo "OK $nombre\n";
}
function rechazoGuardados(callable $accion,int $codigo,string $nombre): void {
    try { $accion(); }
    catch (RuntimeException $e) { comprobarGuardados($e->getCode()===$codigo,$nombre); return; }
    throw new LogicException($nombre);
}

$pdo->beginTransaction();
try {
    consulta("INSERT INTO Usuario(username,email,password) VALUES('Prueba Guardados',?,'!')",[bin2hex(random_bytes(12)).'@example.invalid']);
    $uid=$_SESSION['user_id']=(int)$pdo->lastInsertId();
    consulta("INSERT INTO Categoria(nombre) VALUES('Música')");
    $categoria=(int)$pdo->lastInsertId();
    consulta("INSERT INTO Ubicacion(nombre_lugar,direccion) VALUES('Prueba','Carmelo')");
    $lugar=(int)$pdo->lastInsertId();
    $ids=[];
    foreach (['publico','privado','publico'] as $n=>$tipo) {
        $inicio=time()+3600*5;
        consulta("INSERT INTO Evento(titulo,fecha,hora,estado,id_usuario,id_categoria,id_ubicacion) VALUES('Plan de prueba',?,?,?,?,?,?)",
            [date('Y-m-d',$inicio),date('H:i:s',$inicio),$n===2?'Pendiente':'Aprobado',$uid,$categoria,$lugar]);
        $ids[]=$evento=(int)$pdo->lastInsertId();
        consulta('INSERT INTO EventoExtra(id_evento,visibilidad) VALUES(?,?)',[$evento,$tipo]);
    }
    $lista=guardarLista($uid,0,['nombre'=>'Prueba']);
    guardarLista($uid,$lista,['nombre'=>'Salida','icono'=>'musica','color'=>'azul']);
    rechazoGuardados(fn()=>agregarALaLista($uid+1,$lista,$ids),403,'Solo el dueño puede agregar eventos');
    rechazoGuardados(fn()=>compartirLista($uid+1,$lista,true),403,'Otro usuario no puede activar el enlace');
    rechazoGuardados(fn()=>agregarALaLista($uid,$lista,[$ids[0],PHP_INT_MAX]),404,'Se rechaza el lote incompleto');
    comprobarGuardados(!datosGuardados($uid,$lista)['eventos'],'Sin inserción parcial');
    agregarALaLista($uid,$lista,[...$ids,$ids[0]]);
    $d=datosGuardados($uid,$lista);
    $l=$d['listas'][0];
    comprobarGuardados($l['cantidad']===3 && $l['icono']==='musica' && $l['color']==='azul' && !$d['favoritos'],'Estilo, edición, lote sin duplicados y favoritos independientes');
    rechazoGuardados(fn()=>leerListaCompartida($l['token']),404,'Privada por defecto');
    compartirLista($uid,$lista,true);
    $lectura=leerListaCompartida($l['token']);
    comprobarGuardados(array_column($lectura['eventos'],'id_evento')===[$ids[0]] && !array_key_exists('codigo',$lectura['eventos'][0]),'Solo eventos públicos aprobados, incluso para el dueño');
    compartirLista($uid,$lista,false);
    compartirLista($uid,$lista,true);
    rechazoGuardados(fn()=>leerListaCompartida($l['token']),404,'El enlace revocado sigue invalidado al volver a compartir');
    $evento=obtenerEvento($ids[0]);
    rechazoGuardados(fn()=>guardarAviso($uid,$evento,5),400,'Solo se admiten los plazos previstos');
    consulta("INSERT INTO Participacion(id_usuario,id_evento,estado) VALUES(?,?,'voy')",[$uid,$ids[0]]);
    guardarAviso($uid,$evento,2);
    $total=fn()=>(int)consulta("SELECT COUNT(*) FROM Notificacion WHERE id_usuario=? AND tipo='recordatorios'",[$uid])->fetchColumn();
    recordatorios();
    comprobarGuardados($total()===0,'El aviso de dos horas sustituye el automático de un día');
    guardarAviso($uid,$evento,168);
    consulta('INSERT INTO PerfilExtra(id_usuario,recordatorios) VALUES(?,0) ON DUPLICATE KEY UPDATE recordatorios=0',[$uid]);
    recordatorios();
    comprobarGuardados($total()===0 && !datosGuardados($uid,0)['avisosActivos'],'Preferencias de avisos del perfil');
    consulta('UPDATE PerfilExtra SET recordatorios=1 WHERE id_usuario=?',[$uid]);
    recordatorios();
    recordatorios();
    comprobarGuardados($total()===1 && datosGuardados($uid,0)['favoritos'][0]['recordatorio']===168,'Aviso personalizado único');
    consulta('DELETE FROM EventoFavorito WHERE id_usuario=? AND id_evento=?',[$uid,$ids[0]]);
    comprobarGuardados(!consulta('SELECT 1 FROM AvisoGuardado WHERE id_usuario=?',[$uid])->fetchColumn() && count(datosGuardados($uid,$lista)['eventos'])===3,'Quitar el corazón cancela el aviso personalizado y conserva las listas');
    consulta('DELETE FROM ListaEvento WHERE id=? AND id_usuario=?',[$lista,$uid]);
    comprobarGuardados(!datosGuardados($uid,0)['listas'] && !consulta('SELECT 1 FROM ListaEstilo WHERE id_lista=?',[$lista])->fetchColumn(),'Eliminar la lista quita su estilo');
} finally {
    $pdo->rollBack();
}
