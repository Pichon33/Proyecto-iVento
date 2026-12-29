<?php
session_start();
require_once dirname(__DIR__,3).'/includes/acceso.php';
require_once dirname(__DIR__,2).'/models/user.php';

$evento=eventoAcceso();
$errorCampo='';
$error = '';
$mensaje = '';
$email = '';

if (isset($_SESSION['mensaje'])) {
    $mensaje = $_SESSION['mensaje'];
    unset($_SESSION['mensaje']);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = is_string($_POST['email'] ?? null) ? trim($_POST['email']) : '';
    // La contraseña se compara tal como se escribió, sin escapar ni quitar espacios.
    $contrasena = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';

    if (!csrfValido($_POST['csrf'] ?? null)) {
        http_response_code(403);
        $error = 'La sesión cambió. Recargá el formulario e intentá nuevamente.';
    } else {
        try {
            $accion = datoFormulario('accion');
            if ($accion === 'cancelar') {
                $evento=$_SESSION['auth_login']['evento'] ?? $evento;
                unset($_SESSION['auth_login']);
                header('Location: '.rutaAcceso('login',$evento),true,303); exit;
            } elseif (in_array($accion,['confirmar','reenviar'],true)) {
                if (empty($_SESSION['auth_login'])) { throw new RuntimeException('Primero ingresá tu correo y contraseña.'); }
                if ($accion==='reenviar') {
                    seguridadEnviar($_SESSION['auth_login']);
                    $mensaje='Enviamos un nuevo código. El anterior ya no sirve.';
                } else {
                    $resultado=seguridadConfirmar($_SESSION['auth_login'],datoFormulario('codigo'));
                    $evento=$_SESSION['auth_login']['evento'] ?? $evento;
                    completarAcceso($resultado['cuenta']);
                    header('Location: '.destinoAcceso($evento)); exit;
                }
            } else {
                limitarFormularioAcceso('login',$email);
                if (!filter_var($email,FILTER_VALIDATE_EMAIL) || $contrasena==='' || strlen($contrasena)>72) {
                    $errorCampo=filter_var($email,FILTER_VALIDATE_EMAIL)?'contrasena':'email';
                    throw new RuntimeException($errorCampo==='email'?'Ingresá un correo válido.':'Revisá la contraseña ingresada.');
                }
                $usuarioIniciado=(new User($pdo))->login($contrasena,$email);
                if (!$usuarioIniciado) {
                    $fallo=seguridadConsulta('SELECT id_usuario FROM Usuario WHERE email=?',[$email])->fetchColumn();
                    if ($fallo) actividadCuenta((int)$fallo,'fallo');
                    throw new RuntimeException('El correo o la contraseña no son correctos. Revisalos e intentá de nuevo.');
                }
                $u=seguridadCuenta((int)$usuarioIniciado['id_usuario']);
                if (!hash_equals($usuarioIniciado['password'],$u['password'])) { throw new RuntimeException('La cuenta cambió. Volvé a iniciar sesión.'); }
                if ($u['dos_pasos']) {
                    // La contraseña sola NO crea una sesión autenticada.
                    retirarDispositivo();
                    session_regenerate_id(true);
                    unset($_SESSION['user_id'],$_SESSION['username'],$_SESSION['email'],$_SESSION['rol']);
                    try {
                        $enviado=seguridadIniciar($_SESSION['auth_login'],$u,'login');
                    } finally {
                        if (!empty($_SESSION['auth_login'])) {
                            $_SESSION['auth_login']['evento'] ??= $evento;
                        }
                    }
                    $mensaje=$enviado ? 'Te enviamos un código de seis números.' :
                        'Ya te enviamos un código. Usá el mismo para completar el ingreso.';
                } else {
                    completarAcceso($u);
                    header('Location: '.destinoAcceso($evento)); exit;
                }
            }
        } catch (PDOException $e) {
            $error = 'No pudimos iniciar la sesión. Intentá de nuevo en unos minutos.';
        } catch (RuntimeException $e) {
            $error = $e->getMessage();
        } catch (Throwable $e) {
            $error = 'No pudimos iniciar la sesión. Intentá de nuevo en unos minutos.';
        }
    }
}
$pendiente = !empty($_SESSION['auth_login']);
if ($pendiente && $_SESSION['auth_login']['vence'] < time()) {
    unset($_SESSION['auth_login']); $pendiente=false;
    $error='El tiempo para ingresar terminó. Volvé a escribir tu correo y contraseña.';
}
$esperaEnvio=$pendiente ? seguridadEsperaEnvio($_SESSION['auth_login']['usuario']) : 0;
$pantalla=$pendiente?'codigo':'login';
if ($pendiente) {
    $op=$_SESSION['auth_login'];
    $evento=$op['evento'] ?? $evento;
    $venceCodigo=$op['desafio']!=='' ? (int)seguridadConsulta(
        'SELECT vence FROM DesafioAcceso WHERE id=? AND id_usuario=? AND usado=0 AND intentos<5',
        [$op['desafio'],$op['usuario']]
    )->fetchColumn() : 0;
    $restante=max(0,min($venceCodigo,$op['vence'])-time());
    if ($error!=='' && ($accion??'')==='confirmar') { $errorCampo='codigo'; }
}
require __DIR__.'/acceso.php';
