<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ScrambleDocsTest extends TestCase
{
    use RefreshDatabase;

    public function test_scramble_docs_ui_returns_200(): void
    {
        $response = $this->get('/docs/api');

        $response->assertStatus(200);
        $response->assertSee('Ormavers API Documentation');
    }

    public function test_scramble_openapi_json_returns_valid_spec(): void
    {
        $response = $this->getJson('/docs/api.json');

        $response->assertStatus(200);

        $spec = $response->json();

        $this->assertIsArray($spec);
        $this->assertArrayHasKey('openapi', $spec);
        $this->assertSame('Ormavers API Documentation', $spec['info']['title'] ?? null);
        $this->assertSame('1.0.0', $spec['info']['version'] ?? null);
        $this->assertArrayHasKey('securitySchemes', $spec['components'] ?? []);
        $this->assertSame('Sanctum', $spec['components']['securitySchemes']['http']['bearerFormat'] ?? null);
        $this->assertArrayHasKey('paths', $spec);
        $this->assertNotEmpty($spec['paths']);

        // Pastikan endpoint kunci terdokumentasi dan security sesuai
        $this->assertArrayHasKey('/master/universitas', $spec['paths']);
        $this->assertSame([], $spec['paths']['/master/universitas']['get']['security'] ?? null);
        $this->assertArrayHasKey('/auth/login', $spec['paths']);
        $this->assertSame([], $spec['paths']['/auth/login']['post']['security'] ?? null);
        $this->assertArrayHasKey('/register/bem', $spec['paths']);
        $this->assertArrayHasKey('/admin/events', $spec['paths']);
        $this->assertArrayHasKey('/events', $spec['paths']);
        $this->assertArrayHasKey('/organisasi/identitas', $spec['paths']);
        $this->assertArrayHasKey('/organisasi/event/{id}', $spec['paths']);
        $this->assertArrayHasKey('post', $spec['paths']['/organisasi/event/{id}']);
    }
}
