<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    public static function setUpBeforeClass(): void
    {
        parent::setUpBeforeClass();

        $connection = (string) ($_ENV['DB_CONNECTION'] ?? getenv('DB_CONNECTION') ?: '');
        $database = (string) ($_ENV['DB_DATABASE'] ?? getenv('DB_DATABASE') ?: '');

        if ($connection !== 'mysql' || ! preg_match('/_(?:test|testing)$/', $database)) {
            throw new \RuntimeException(
                'Tests require a dedicated MySQL database whose name ends in _test or _testing. '
                . "Refusing to use connection [{$connection}] database [{$database}]."
            );
        }
    }
}
