<?php
session_start();
require_once dirname(__DIR__,3).'/includes/acceso.php';
require_once dirname(__DIR__,2).'/models/user.php';

$evento=eventoAcceso();
$errorCampo='';
$error = '';
$usuario = '';
$email = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $usuario = is_string($_POST['username'] ?? null) ? trim($_POST['username']) : '';
    $email = is_string($_POST['email'] ?? null) ? trim($_POST['email']) : '';
    $contrasena = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';
    $confirmar = is_string($_POST['confirm_password'] ?? null) ? $_POST['confirm_password'] : '';

    if (!csrfValido($_POST['csrf'] ?? null)) {
        http_response_code(403);
        $error = 'La sesión cambió. Recargá el formulario e intentá nuevamente.';
    } elseif ($usuario === '') {
        $errorCampo='usuario';
        $error = 'Completá tu nombre de usuario.';
    } elseif (mb_strlen($usuario) > 255) {
        $errorCampo='usuario';
        $error = 'El nombre de usuario puede tener hasta 255 caracteres.';
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errorCampo='email';
        $error = 'Ingresá un correo válido.';
    } elseif ($contrasena !== $confirmar) {
        $errorCampo='confirmar';
        $error = 'Las contraseñas no coinciden. Escribí la misma en ambos campos.';
    } elseif (strlen($contrasena) > 72) {
        $errorCampo='contrasena';
        $error = 'La contraseña es demasiado larga. Usá una más corta (hasta 72 bytes).';
    } elseif (mb_strlen($contrasena)<6 || !validarContrasena($contrasena)) {
        $errorCampo='contrasena';
        $error = 'La contraseña debe tener al menos 6 caracteres, una mayúscula, una minúscula y un número o uno de estos símbolos: !@#$%^&*.';
    } else {
        try {
            limitarFormularioAcceso('registro',$email);
            $usuarioObj = new User($pdo);
            $usuarioObj->register($usuario, $contrasena, $email);
            $idNuevo=(int)$pdo->lastInsertId();
            // El alta ya creó la cuenta. Si no se puede abrir la sesión, permitir el ingreso normal.
            try {
                $cuentaNueva=seguridadCuenta($idNuevo);
                if ($cuentaNueva['dos_pasos']) { throw new RuntimeException(); }
                completarAcceso($cuentaNueva);
            } catch (Throwable $e) {
                $_SESSION['mensaje']='Cuenta creada. Iniciá sesión para continuar.';
                header('Location: '.rutaAcceso('login',$evento));
                exit;
            }
            $_SESSION['bienvenida']=['usuario'=>$idNuevo,'evento'=>$evento];
            header('Location: index.php?ruta=bienvenida');
            exit;
        } catch (PDOException $e) {
            if (($e->errorInfo[1] ?? null) === 1062) {
                $errorCampo='email';
                $error = 'Ya existe una cuenta con ese correo. Iniciá sesión o usá otro correo.';
            } else {
                $error = 'No pudimos crear la cuenta. Intentá de nuevo en unos minutos.';
            }
        } catch (RuntimeException $e) {
            $error = $e->getMessage();
        } catch (Exception $e) {
            $error = 'No pudimos crear la cuenta. Intentá de nuevo en unos minutos.';
        }
    }
}
$mensaje='';
$pantalla='registro';
require __DIR__.'/acceso.php';
