// Cliente HTTP de la API: antepone /api y devuelve promesas tipadas (el tipo se indica en cada llamada: api.get<Service[]>('/services')).
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

type Params = Record<string, string | number | boolean>;

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  get = <T = unknown>(u: string, params?: Params) => firstValueFrom(this.http.get<T>('/api' + u, { params }));
  post = <T = unknown>(u: string, body: unknown = {}, headers?: Record<string, string>) => firstValueFrom(this.http.post<T>('/api' + u, body, { headers }));
  put = <T = unknown>(u: string, body: unknown = {}) => firstValueFrom(this.http.put<T>('/api' + u, body));
  del = <T = unknown>(u: string, body?: unknown) => firstValueFrom(this.http.delete<T>('/api' + u, { body }));
}
