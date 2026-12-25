<?php

namespace App\Providers;

use App\Models\Pengguna;
use Dedoc\Scramble\Scramble;
use Dedoc\Scramble\Support\Generator\OpenApi;
use Dedoc\Scramble\Support\Generator\Operation;
use Dedoc\Scramble\Support\Generator\SecurityScheme;
use Dedoc\Scramble\Support\RouteInfo;
use Illuminate\Auth\Middleware\Authenticate;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::define('viewApiDocs', function (?Pengguna $user = null): bool {
            return app()->environment('local', 'testing')
                || ($user !== null && $user->hasRole('super_admin'));
        });

        $authMiddlewarePatterns = ['auth', 'auth:*', Authenticate::class, Authenticate::class.':*'];

        Scramble::configure()
            ->resolveOperationMethodsUsing(function (Route $route): string {
                $methods = array_map('strtolower', $route->methods());

                if (in_array('post', $methods, true) && in_array('put', $methods, true)) {
                    return 'post';
                }

                return $methods[0];
            })
            ->withOperationTransformers(function (Operation $operation, RouteInfo $routeInfo) use ($authMiddlewarePatterns): void {
                $isProtected = collect($routeInfo->route->gatherMiddleware())
                    ->some(fn (string $middleware): bool => Str::is($authMiddlewarePatterns, $middleware));

                if (! $isProtected) {
                    $operation->security = [];
                }
            })
            ->withDocumentTransformers(function (OpenApi $openApi): void {
                $openApi->info->title = 'Ormavers API Documentation';

                $openApi->secure(
                    SecurityScheme::http('bearer', 'Sanctum')
                        ->setDescription('Gunakan token Sanctum dengan format: Bearer {token}')
                );
            });

        RateLimiter::for('login', function (Request $request) {
            $username = (string) $request->input('username');

            return Limit::perMinute(5)->by($username.'|'.$request->ip());
        });

        RateLimiter::for('registrasi-bem', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });

        RateLimiter::for('registrasi-hmj-ukm', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });

        RateLimiter::for('registrasi-anggota', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });
    }
}
