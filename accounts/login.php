<?php
/**
 * This simple script completes a user's login by establishing the
 * remaining session variables. Up to this point, only the 'userid'
 * variable has been established.
 * PHP Version 7.4
 * 
 * @package Ktesa
 * @author  Ken Cowles <krcowles29@gmail.com>
 * @license No license to date
 */
session_start();

require "../php/global_boot.php";
verifyAccess('ajax');
define("UX_DAY", 60*60*24); // unix timestamp value for 1 day

$userid = filter_input(INPUT_POST, 'ix', FILTER_SANITIZE_NUMBER_INT);

// Required to properly handle cookie 'secure' argument
if (file_exists(__DIR__ . '/env.local.php')) {
    include_once __DIR__ . '/env.local.php';
}
if (!defined('APP_ENV')) {
    define('APP_ENV', 'production'); // fail-safe default
}
$userReq = "SELECT `username` FROM `USERS` WHERE `userid`=?;";
$user_data = $pdo->prepare($userReq);
$user_data->execute([$userid]);
$vars = $user_data->fetch(PDO::FETCH_ASSOC);
$_SESSION['username']     = $vars['username'];
$_SESSION['userid']       = $userid;
$_SESSION['cookie_state'] = "OK";
$cookie_expire = time() + 10 * UX_DAY * 365;
$cookie_name   = 'nmh_mstr';
if ($userid == '1') {
    $browser_cookie = 'mstr';
} elseif ($userid == '2') {
    $browser_cookie = 'mstr2';
} elseif ($userid == '14') {
    $browser_cookie = 'Rockcogar';
} else {
    $cookie_name = 'nmh_id';
    $browser_cookie = $vars['username'];
    $cookie_expire  =  time() + UX_DAY * 365;
}
setcookie(
    $cookie_name, $browser_cookie, [
        'expires'  => $cookie_expire,
        'path'     => '/',
        'domain'   => '',
        'secure'   => (APP_ENV === 'production'),
        'httponly' => true,
        'samesite' => 'Lax',
    ]
);
echo "OK";
