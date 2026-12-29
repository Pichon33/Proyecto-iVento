<?php
// GeoJSON usa [longitud, latitud]. El formulario y Recorrido usan [latitud, longitud].
function fronteraUruguay(): array
{
    static $anillo;
    if (!isset($anillo)) {
        $datos = json_decode(
            file_get_contents(__DIR__ . '/../../public/data/uruguay.geojson'),
            true,
            512,
            JSON_THROW_ON_ERROR,
        );
        $anillo = $datos['features'][0]['geometry']['coordinates'][0];
    }
    return $anillo;
}

// Prueba de paridad y cruce de segmentos. Dos extremos interiores pueden
// quedar a ambos lados de una bahía o de un meandro de la frontera.
function dentroDeUruguay(float $lat, float $lng, ?array $anterior = null): bool
{
    if (!is_finite($lat) || !is_finite($lng) || $lat < -36 || $lat > -29 || $lng < -59 || $lng > -52) {
        return false;
    }
    $anillo = fronteraUruguay();
    [$y, $x] = $anterior ?? [$lat, $lng];
    $minY = min($y, $lat);
    $maxY = max($y, $lat);
    $minX = min($x, $lng);
    $maxX = max($x, $lng);
    $dentro = false;
    [$a, $b] = $anillo[0];
    for ($i = 1, $n = count($anillo); $i < $n; $i++) {
        [$c, $d] = $anillo[$i];
        if ($b > $lat !== $d > $lat && $lng < $a + (($lat - $b) * ($c - $a)) / ($d - $b)) {
            $dentro = !$dentro;
        }
        if (
            $anterior &&
            !(
                ($b < $minY && $d < $minY) ||
                ($b > $maxY && $d > $maxY) ||
                ($a < $minX && $c < $minX) ||
                ($a > $maxX && $c > $maxX)
            )
        ) {
            $ladoA = ($lng - $x) * ($b - $y) - ($lat - $y) * ($a - $x);
            $ladoB = ($lng - $x) * ($d - $y) - ($lat - $y) * ($c - $x);
            $ladoC = ($c - $a) * ($y - $b) - ($d - $b) * ($x - $a);
            $ladoD = ($c - $a) * ($lat - $b) - ($d - $b) * ($lng - $a);
            if ($ladoA * $ladoB <= 0 && $ladoC * $ladoD <= 0) {
                return false;
            }
        }
        $a = $c;
        $b = $d;
    }
    return $dentro;
}
