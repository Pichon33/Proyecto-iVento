<?php
require_once __DIR__.'/../src/models/territorio.php';
$centros=json_decode(file_get_contents(__DIR__.'/../public/data/centros-colonia.json'),true,512,JSON_THROW_ON_ERROR);
$ciudades=require __DIR__.'/../includes/ciudades.php';
foreach ($ciudades as $ciudad) {
    if (!isset($centros[$ciudad]) || !dentroDeUruguay(...$centros[$ciudad])) throw new RuntimeException($ciudad);
}
foreach ([
    [[-34.4340581,-57.4333048],true],
    [[-34.905,-56.19],true],
    [[-34.47,-57.84],true],
    [[-34.60,-58.38],false],
    [[-31.39,-58.03],false],
    [[-30.84,-55.53],false],
    [[-34.48,-57.43],false],
    [[-34.47,-57.84,[-34.905,-56.19]],false],
    [[-34.435,-57.43541,[-34.43,-57.432]],true]
] as [$args,$esperado]) {
    if (dentroDeUruguay(...$args)!==$esperado) throw new RuntimeException(json_encode($args));
}
echo count($ciudades)." localidades y 9 casos geográficos correctos.\n";
