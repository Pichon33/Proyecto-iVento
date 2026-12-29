<?php
session_start();
require_once dirname(__DIR__,3).'/includes/acceso.php';
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');

$pantalla='recuperar';
$error=$errorCampo=$mensaje='';
$flujo=$_SESSION['recuperacion']??[];
if ((isset($flujo['hasta']) && $flujo['hasta']<=time()) ||
    (($flujo['etapa']??'')==='listo' && ($_GET['paso']??'')!=='listo')) {
    unset($_SESSION['recuperacion']);
    $flujo=[];
}
$evento=eventoAcceso() ?: ($flujo['evento']??0);
$etapa=$flujo['etapa']??'solicitar';
$email=$flujo['email']??'';
$recuperarUrl=rutaAcceso('recuperar',$evento);

if (isset($_GET['token'])) {
    // Validar antes de cargar recursos. Solo queda el hash en la sesión.
    $nuevo=['etapa'=>'invalido','evento'=>$evento];
    try {
        limitarAcceso('restablecer:enlace:'.($_SERVER['REMOTE_ADDR']??'local'),60,900);
        $token=$_GET['token'];
        if (is_string($token) && preg_match('/^[a-f0-9]{64}$/D',$token)) {
            $hash=hash('sha256',$token);
            desafioRestablecimiento($hash);
            $nuevo['etapa']='clave';
            $nuevo['hash']=$hash;
        }
    } catch (RuntimeException $e) {
        // Nunca devolver el token ni distinguir enlaces usados de enlaces inválidos.
    }
    $_SESSION['recuperacion']=$nuevo;
    header('Location: '.$recuperarUrl,true,303);
    exit;
}

if ($_SERVER['REQUEST_METHOD']==='POST') {
    $accion=datoFormulario('accion') ?: 'solicitar';
    if (!csrfValido($_POST['csrf']??null)) {
        http_response_code(403);
        $error='La sesión cambió. Recargá el formulario e intentá nuevamente.';
    } else {
        try {
            if ($accion==='cancelar' || $accion==='corregir') {
                // Solo se puede recuperar para edición la dirección escrita en este navegador.
                $_SESSION['recuperacion']=['etapa'=>'solicitar','evento'=>$evento,'hasta'=>time()+900,
                    'email'=>$accion==='corregir' ? $email : ''];
                header('Location: '.$recuperarUrl,true,303);
                exit;
            }
            if ($accion==='guardar') {
                $clave=is_string($_POST['password']??null)?$_POST['password']:'';
                $confirmar=is_string($_POST['confirm_password']??null)?$_POST['confirm_password']:'';
                $etapa='clave';
                $u=restablecerContrasena($flujo['hash']??'', $clave, $confirmar);
                retirarDispositivo();
                $_SESSION=[];
                session_regenerate_id(true);
                $_SESSION['csrf']=bin2hex(random_bytes(32));
                $_SESSION['recuperacion']=['etapa'=>'listo','evento'=>$evento];
                responderAntesDelCorreo('recuperar&paso=listo');
                try { enviarMensajeCorreo($u['email'],'Tu contraseña de iVento cambió',
                    "Tu contraseña fue actualizada y cerramos las sesiones anteriores.\n".
                    "El ingreso en dos pasos conserva su configuración.\n\n".
                    "Si no hiciste este cambio, recuperá tu contraseña desde iVento y revisá la seguridad de tu correo.\n\niVento"); }
                catch (Throwable $e) { error_log('iVento: no se pudo entregar el aviso de cambio de contraseña.'); }
                exit;
            }
            if ($accion==='reenviar') {
                if ($etapa!=='enviado' || !$email) {
                    throw new RuntimeException('Ingresá el correo de tu cuenta para pedir otro enlace.');
                }
                if ($flujo['reenviar']>time()) {
                    header('Location: '.$recuperarUrl,true,303);
                    exit;
                }
            } elseif ($accion==='solicitar') {
                $etapa='solicitar';
                $email=datoFormulario('email');
                if (!filter_var($email,FILTER_VALIDATE_EMAIL) || strlen($email)>255) {
                    $errorCampo='email';
                    throw new RuntimeException('Ingresá un correo válido.');
                }
            } else {
                throw new RuntimeException('Recargá la página e intentá de nuevo.');
            }

            $envio=prepararRestablecimiento($email);
            // El aviso y la espera son iguales aunque la cuenta no exista o se haya alcanzado el límite.
            $_SESSION['recuperacion']=['etapa'=>'enviado','email'=>$email,'evento'=>$evento,
                'reenviar'=>time()+60,'hasta'=>time()+900];
            responderAntesDelCorreo('recuperar');
            if ($envio) enviarRestablecimiento($envio);
            exit;
        } catch (PDOException $e) {
            $error='No pudimos completar la operación. Intentá de nuevo más tarde.';
        } catch (RuntimeException $e) {
            $error=$e->getMessage();
            if ($accion==='guardar' && http_response_code()!==429) {
                $errorCampo=$clave!==$confirmar?'confirmar':'contrasena';
            }
        } catch (Throwable $e) {
            $error='No pudimos completar la operación. Intentá de nuevo más tarde.';
        }
    }
}

if ($etapa==='clave') {
    try {
        $desafio=desafioRestablecimiento($flujo['hash']??'');
        $restante=max(0,(int)$desafio['vence']-time());
    } catch (RuntimeException $e) {
        $etapa='invalido';
        $error=$errorCampo='';
    }
}
if (in_array($etapa,['listo','invalido'],true)) unset($_SESSION['recuperacion']);
if ($etapa==='enviado') $esperaEnvio=max(0,$flujo['reenviar']-time());
$paso=match ($etapa) {
    'solicitar'=>1,'enviado','invalido'=>2,'clave'=>3,'listo'=>4
};
require __DIR__.'/acceso.php';
