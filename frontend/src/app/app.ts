import { Component } from '@angular/core';
import { AvisoPage } from './features/aviso/aviso-page';

@Component({
  imports: [AvisoPage],
  selector: 'app-root',
  template: '<app-aviso-page />',
})
export class App {}
