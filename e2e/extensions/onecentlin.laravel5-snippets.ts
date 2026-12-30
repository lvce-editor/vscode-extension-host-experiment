import { completes, expands, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'onecentlin.laravel5-snippets',
  version: '1.19.1',
  sha256: '9794a56808128cd78fb1406af525effebd48173c8de79de06de01b1b08c7880f',
  tests: [
    completes('a.php', '<?php\nArr::acc‸', 'Arr::accessible', { result: '<?php\nArr::accessible($value)' }),
    completes('a.php', '<?php\nArr::add‸', 'Arr::add', { result: "<?php\nArr::add($array, 'key', $value)" }),
    completes('a.php', '<?php\nAuth::che‸', 'Auth::check', { result: '<?php\nAuth::check()' }),
    completes('a.php', '<?php\nCache::fl‸', 'Cache::flush', { result: '<?php\nCache::flush();' }),
    completes('a.php', '<?php\nConfig::g‸', 'Config::get', { result: "<?php\nConfig::get('key', 'default');" }),
    completes('a.php', '<?php\nLog::deb‸', 'Log::debug', { result: '<?php\nLog::debug("message");' }),
    completes('a.php', '<?php\nHash::ma‸', 'Hash::make', { result: '<?php\nHash::make($value)' }),
    completes('a.php', '<?php\nRoute::any‸', 'Route::any', {
      result: "<?php\nRoute::any('users/{id}', function ($id) {\n    \n});",
    }),
    completes('a.php', '<?php\nResponse::js‸', 'Response::json', {
      result: '<?php\nreturn response()->json($data, 200, $headers);',
    }),
    completes('a.php', '<?php\nSession::fl‸', 'Session::flash', {
      result: "<?php\n$request->session()->flash('key', $value);",
    }),
    completes('a.php', '<?php\nStr::af‸', 'Str::after', { result: "<?php\nStr::after($subject, 'search')" }),
    expands('b.php', 'Passport::routes', 'Passport::routes();'),
  ],
}
