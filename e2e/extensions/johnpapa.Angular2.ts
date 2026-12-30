import { completes, expands, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'johnpapa.Angular2',
  version: '22.0.0',
  sha256: 'b6e1bfe71880df6482e2d4563fb17c36ff1911d29f06acd211334d2d02d1c2b6',
  tests: [
    expands('app.routes.ts', 'a-route-path-default', "{ path: '', pathMatch: 'full', redirectTo: 'path' },"),
    expands('app.routes.ts', 'a-route-path-404', "{ path: '**', component: PathNotFoundComponent },"),
    expands('app.routes.ts', 'a-route-path-eager', "{ path: 'path', component: NameComponent },"),
    expands('data.service.ts', 'a-httpclient-get', "return this.httpClient.get('url');"),
    expands('item.component.ts', 'a-output-event', '@Output() eventName = new EventEmitter<eventType>();'),
    expands('item.component.ts', 'a-subscribe', 'this.service.function\n  .subscribe(arg => this.property = arg);\n'),
    expands('data.service.ts', 'a-rxjs-import', "import { Observable } from 'rxjs';\n"),
    expands('item.actions.ts', 'a-ngrx-create-action', "export const action = createAction('[Source] Event');"),
    completes('a.component.html', '<div a-class‸></div>', 'a-class', { result: '<div [class]="expression"></div>' }),
    completes('a.component.html', '<li a-ngFor‸></li>', 'a-ngFor', { result: '<li *ngFor="let item of list"></li>' }),
    completes('a.component.html', '<div a-style‸></div>', 'a-style', {
      result: '<div [style.property]="expression"></div>',
    }),
    completes('a.component.html', '<p a-ngIfElse‸></p>', 'a-ngIfElse', {
      result: '<p *ngIf="expression;else templateName"></p>',
    }),
  ],
}
