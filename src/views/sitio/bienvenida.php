<?php
session_start();
require_once dirname(__DIR__,3).'/includes/acceso.php';

$usuarioNuevo=(int)($_SESSION['user_id']??0);
if (!$usuarioNuevo || ($_SESSION['bienvenida']['usuario']??null)!==$usuarioNuevo) {
    header('Location: index.php?ruta=home');
    exit;
}
$bienvenida=&$_SESSION['bienvenida'];
$evento=$bienvenida['evento'];
$paso=!empty($bienvenida['lista']) ? 3 : (isset($bienvenida['ciudad']) && ($_GET['paso']??'')==='intereses' ? 2 : 1);
$ciudad=$bienvenida['ciudad']??'';
$opciones=[];
$marcados=[];
$mensaje=$error=$errorCampo='';
$pantalla='bienvenida';

if ($paso===2) {
    $categorias=$pdo->query('SELECT DISTINCT nombre FROM Categoria ORDER BY nombre')->fetchAll(PDO::FETCH_COLUMN);
    foreach ($categorias as $nombre) {
        $nombre=trim(str_replace(',',' ',$nombre));
        if ($nombre!=='') $opciones[mb_strtolower($nombre)] ??= $nombre;
    }
}
if ($_SERVER['REQUEST_METHOD']==='POST') {
    $accion=datoFormulario('accion');
    if (!csrfValido($_POST['csrf']??null)) {
        http_response_code(403);
        $error='La sesión cambió. Recargá la página e intentá de nuevo.';
    } elseif ($accion==='omitir' || $paso===3) {
        unset($_SESSION['bienvenida']);
        header('Location: '.destinoAcceso($evento),true,303);
        exit;
    } elseif ($paso===1 && $accion==='ciudad') {
        $ciudad=datoFormulario('ciudad');
        if (!is_string($_POST['ciudad']??null) || ($ciudad!=='' && !isset(CIUDADES_PERFIL[$ciudad]))) {
            $error='Elegí una ciudad del departamento de Colonia.';
        } else {
            // La ciudad queda como borrador hasta que se confirme el segundo paso.
            $bienvenida['ciudad']=$ciudad;
            header('Location: index.php?ruta=bienvenida&paso=intereses',true,303);
            exit;
        }
    } elseif ($paso===2 && $accion==='guardar') {
        $elegidos=$_POST['gustos']??[];
        if (!is_array($elegidos) || array_filter($elegidos,fn($g)=>!is_string($g)||!in_array($g,$opciones,true))) {
            $error='Revisá los intereses seleccionados.';
        } else {
            $marcados=array_unique($elegidos);
            $intereses=implode(',',$marcados);
            if (mb_strlen($intereses)>500) {
                $error='La selección supera los 500 caracteres. Quitá algún interés.';
            } else {
                try {
                    $pdo->beginTransaction();
                    if ($ciudad!=='') {
                        seguridadConsulta('INSERT INTO PerfilUsuario(id_usuario,ubicacion) VALUES(?,?)
                            ON DUPLICATE KEY UPDATE ubicacion=VALUES(ubicacion)',[$usuarioNuevo,$ciudad]);
                    }
                    if ($intereses!=='') {
                        seguridadConsulta('INSERT INTO PerfilExtra(id_usuario,intereses) VALUES(?,?)
                            ON DUPLICATE KEY UPDATE intereses=VALUES(intereses)',[$usuarioNuevo,$intereses]);
                    }
                    $pdo->commit();
                    if ($ciudad!=='') $_SESSION['ciudad']=$ciudad;
                    $bienvenida['lista']=true;
                    header('Location: index.php?ruta=bienvenida',true,303);
                    exit;
                } catch (PDOException $e) {
                    if ($pdo->inTransaction()) $pdo->rollBack();
                    $error='No pudimos guardar tus preferencias. Intentá de nuevo o completalas desde Editar perfil.';
                }
            }
        }
    } else {
        $error='Volvé a intentar desde este paso.';
    }
}
require __DIR__.'/acceso.php';
