<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureActive
{
    public function handle(Request $request, Closure $next): Response
    {
        // Fortify resolves pending two-factor challenges directly from the model.
        $pending = $request->session()->get('login.id');
        $invalidChallenge = $pending && $request->routeIs('two-factor.login', 'two-factor.login.store')
            && ! Auth::guard('web')->getProvider()->retrieveById($pending);

        if ($invalidChallenge || $request->user()?->active === false) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            throw new AuthenticationException;
        }

        return $next($request);
    }
}
