import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

const USER_KEY = 'currentUser';

@Injectable({
  providedIn: 'root'
})
export class StorageService {
  private isLoggedInSubject = new BehaviorSubject<boolean>(this.hasToken());
  public isLoggedIn$ = this.isLoggedInSubject.asObservable();

  constructor() { }

  clean(): void {
    window.localStorage.clear();
    this.isLoggedInSubject.next(false);
  }

  public saveUser(user: any): void {
    window.localStorage.removeItem(USER_KEY);
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.isLoggedInSubject.next(true);
  }

  public getUser(): any {
    const user = window.localStorage.getItem(USER_KEY);
    if (user) {
      return JSON.parse(user);
    }

    return null;
  }

  private hasToken(): boolean {
    return !!window.localStorage.getItem(USER_KEY);
  }

  public isLoggedIn(): boolean {
    return this.hasToken();
  }
}
