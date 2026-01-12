import { Component, OnInit } from '@angular/core';
import { StorageService } from '../../_services/storage.service';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  username: string = '';
  roles: string[] = [];

  constructor(private storageService: StorageService) { }

  ngOnInit(): void {
    const user = this.storageService.getUser ();
    if (user) {
      this.username = user.username;
      this.roles = user.roles || [];
    }
  }

  logout(): void {
    this.storageService.clean();
    window.location.href = '/login';
  }
}
