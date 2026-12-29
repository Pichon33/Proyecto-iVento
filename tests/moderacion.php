<?php
// Ejecutar con php tests/seguridad.php --moderacion. Solo datos creados por esta ejecución.
if (PHP_SAPI!=='cli' || !isset($prefijo,$tmp,$id)) exit;
$eventoQa=$lugarQa=$categoriaQa=null;
$archivoQa='public/img/eventos/foto-'.bin2hex(random_bytes(16)).'.jpg';
try {
    qSeg('INSERT INTO Ubicacion(nombre_lugar,direccion) VALUES(?,?)',[$prefijo,'Plaza principal']);
    $lugarQa=(int)$pdo->lastInsertId();
    qSeg('INSERT INTO Categoria(nombre) VALUES(?)',[$prefijo]);
    $categoriaQa=(int)$pdo->lastInsertId();
    qSeg("INSERT INTO Evento(titulo,descripcion,fecha,hora,estado,imagen,id_usuario,id_categoria,id_ubicacion)
        VALUES(?,?,CURRENT_DATE,'18:30','Pendiente','public/img/demo/musica.jpg',?,?,?)",
        ['Festival de música en la plaza','Encuentro de bandas locales en Juan Lacaze.',$id,$categoriaQa,$lugarQa]);
    $eventoQa=(int)$pdo->lastInsertId();
    qSeg('INSERT INTO Comentario(id_usuario,id_evento,texto) VALUES(?,?,?)',[$id,$eventoQa,'¿Dónde consigo entradas para el festival?']);
    $comentarioQa=(int)$pdo->lastInsertId();
    if (!copy($raiz.'/public/img/demo/musica.jpg',$raiz.'/'.$archivoQa)) throw new RuntimeException('No se pudo copiar la foto.');
    qSeg('INSERT INTO FotoEvento(id_usuario,id_evento,imagen,descripcion) VALUES(?,?,?,?)',[$id,$eventoQa,$archivoQa,'Escenario principal']);
    $fotoQa=(int)$pdo->lastInsertId();
    $ids=[];
    foreach ([
        'usuario'=>[$id,'Este perfil parece duplicado.','descartado'],
        'evento'=>[$eventoQa,'La fecha del evento no coincide con la del afiche.','resuelto'],
        'foto'=>[$fotoQa,'La imagen no corresponde a este evento.','revisando'],
        'comentario'=>[$comentarioQa,'Revisar este mensaje por posible publicidad.','abierto']
    ] as $tipo=>[$destino,$motivo,$estado]) {
        qSeg('INSERT INTO Reporte(id_usuario,tipo,destino,motivo,estado) VALUES(?,?,?,?,?)',[$id,$tipo,$destino,$motivo,$estado]);
        $ids[$tipo]=(int)$pdo->lastInsertId();
    }
    $detalle='api&accion=reporte&id=';
    $imagen='api&accion=foto-reporte&id='.$ids['foto'];
    $guardar='api&accion=moderar&id=';
    $cambio=['estado'=>'resuelto','revision'=>0,'motivo'=>'Se verificó el contenido.'];
    comprobarSeg(webSeg('moderacion',$a)['status']===302,'Un visitante debe iniciar sesión');
    loginSeg($a,$email,$password);
    $csrf=csrfSeg('login',$a);
    foreach (['moderacion','api&accion=reportes',$detalle.$ids['foto'],$imagen] as $ruta) {
        comprobarSeg(webSeg($ruta,$a)['status']===403,'Acceso restringido a '.$ruta);
    }
    comprobarSeg(webSeg($guardar.$ids['evento'],$a,$cambio,false,$csrf)['status']===403,'Una cuenta común no puede revisar');
    qSeg("UPDATE Usuario SET rol='Administrador' WHERE id_usuario=? AND username=?",[$id,$prefijo]);
    loginSeg($b,$email,$password);
    $csrf=csrfSeg('login',$b);
    $leer=static fn($ruta)=>json_decode(webSeg($ruta,$b)['html'],true);
    $post=static fn($reporte,$datos)=>webSeg($guardar.$reporte,$b,$datos,false,$csrf)['status'];
    comprobarSeg(str_contains(webSeg('moderacion',$b)['html'],'public/js/moderacion.js'),'El administrador ve el panel');
    foreach ($ids as $tipo=>$rid) {
        $fila=$leer($detalle.$rid);
        comprobarSeg(isset($fila['vista']['titulo']) && $fila['reporte']['tipo']===$tipo && !isset($fila['vista']['email']),'Vista previa de '.$tipo);
    }
    comprobarSeg(webSeg($imagen,$b)['html']===file_get_contents($raiz.'/'.$archivoQa),'Entrega privada de la foto reportada');
    $lista=$leer('api&accion=reportes&tipo=comentario&pendientes=1');
    comprobarSeg($lista['totales']['abierto']>=1 && $lista['reportes'][0]['tipo']==='comentario','Filtro por tipo, pendientes y contadores');
    comprobarSeg(webSeg('api&accion=reportes&desde=2026-02-30',$b)['status']===400,'Rechaza fechas inexistentes');
    $r=$ids['comentario'];
    comprobarSeg(webSeg($guardar.$r,$b,$cambio,false,'invalido')['status']===403,'La edición exige CSRF');
    comprobarSeg($post($r,['motivo'=>' ']+$cambio)===400,'La decisión exige un motivo');
    comprobarSeg($post($r,['ocultar'=>true]+$cambio)===400,'Ocultar requiere confirmación');
    $ocultar=['ocultar'=>true,'confirmar'=>true]+$cambio;
    comprobarSeg($post($ids['usuario'],$ocultar)===400,'No se ocultan perfiles');
    comprobarSeg($post($r,['estado'=>'descartado']+$ocultar)===400,'Descartar no permite ocultar');
    comprobarSeg($post($ids['evento'],['estado'=>'revisando']+$cambio)===200,'Guarda una revisión');
    comprobarSeg($post($r,$ocultar)===200,'Se oculta el comentario confirmado');
    $fila=$leer($detalle.$r);
    $h=$fila['historial'][0];
    comprobarSeg(!(int)$fila['vista']['visible'] && $h['administrador']===$prefijo && (int)$h['id_admin']===$id &&
        $h['motivo']===$cambio['motivo'] && $h['instante'] && $h['anterior']==='abierto' && $h['estado']==='resuelto' && (int)$h['ocultado']===1,'Historial con autor, momento, transición, motivo y visibilidad');
    comprobarSeg($post($r,$cambio)===409,'Evita sobrescribir revisiones simultáneas');
    comprobarSeg($post($r,['revision'=>$h['id'],'estado'=>'revisando']+$cambio)===200 && count($leer($detalle.$r)['historial'])===2,'Se conserva el historial al reabrir');
    comprobarSeg($post($ids['foto'],$ocultar)===200 && webSeg($imagen,$b)['status']===200 && webSeg('api&accion=foto-evento&id='.$fotoQa,$b)['status']===404,'La foto oculta sigue disponible solo en la revisión');
    qSeg("UPDATE Evento SET estado='Aprobado' WHERE id_evento=?",[$eventoQa]);
    $rev=$leer($detalle.$ids['evento'])['historial'][0]['id'];
    comprobarSeg($post($ids['evento'],['revision'=>$rev]+$ocultar)===200 && $leer($detalle.$ids['evento'])['vista']['estado']==='Pendiente','Retira el evento sin eliminarlo');
    qSeg('DELETE FROM Comentario WHERE id=? AND id_usuario=?',[$comentarioQa,$id]);
    comprobarSeg($leer($detalle.$r)['vista']===null,'Admite contenido eliminado');
    for ($i=0;$i<13;$i++) qSeg("INSERT INTO Reporte(id_usuario,tipo,destino,motivo,fecha) VALUES(?,'evento',?,?,'2024-01-15 12:00:00')",[$id,$eventoQa,$prefijo]);
    $pag=$leer('api&accion=reportes&desde=2024-01-15&hasta=2024-01-15&tipo=evento&pagina=2');
    comprobarSeg($pag['total']>=13 && $pag['pagina']===2 && count($pag['reportes'])>=1,'Filtra por fecha y pagina los resultados');
    echo "$cuentaPruebas comprobaciones de moderación correctas.\n";
} finally {
    if (is_file($raiz.'/'.$archivoQa)) unlink($raiz.'/'.$archivoQa);
    if ($eventoQa) qSeg('DELETE FROM Evento WHERE id_evento=? AND id_usuario=?',[$eventoQa,$id]);
    if ($categoriaQa) qSeg('DELETE FROM Categoria WHERE id_categoria=? AND nombre=?',[$categoriaQa,$prefijo]);
    if ($lugarQa) qSeg('DELETE FROM Ubicacion WHERE id_ubicacion=? AND nombre_lugar=?',[$lugarQa,$prefijo]);
}
