<?php
/**
 * Temp
 * PHP Verison 8.3.9
 * 
 * @package Ktesa
 * @author  Ken Cowles<krcowles29@gmail.com>
 * @license No license to date
 */
require "../php/global_boot.php";
$selectReq = "SELECT `indxNo`, `rating` FROM `HIKES`;";
$ratings = $pdo->query($selectReq)->fetchAll(PDO::FETCH_KEY_PAIR);
$json_ratings = json_encode($ratings);
file_put_contents("rate_col.txt", $json_ratings);
echo "DONE";
/*
foreach ($ratings as $indx => $rating) {
    switch ($rating) {
        case "great":
            //$ratings[$indx] = "green";
            $greenReq = "UPDATE `HIKES` SET `rating`=? WHERE `indxNo`=?;";
            $greenUpdate = $pdo->prepare($greenReq);
            $greenUpdate->execute(["green", $indx]);
            break;
        case "worthwhile":
            $blueReq = "UPDATE `HIKES` SET `rating`=? WHERE `indxNo`=?;";
            $blueUpdate = $pdo->prepare($blueReq);
            $blueUpdate->execute(["blue", $indx]);
            //$ratings[$indx] = "blue";
    }
}
*/
