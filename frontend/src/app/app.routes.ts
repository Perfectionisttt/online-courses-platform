import { Routes } from '@angular/router';
import { roleGuard } from './core/guards';

/**
 * Lazy-loaded routes: each page's code downloads only when visited.
 * Guards run before the page loads (roleGuard also handles "not logged in").
 */
export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/home').then(m => m.Home), title: 'LearnHub — Online Courses' },
  { path: 'courses', loadComponent: () => import('./features/courses').then(m => m.Courses), title: 'Courses — LearnHub' },
  { path: 'courses/:id', loadComponent: () => import('./features/course-details').then(m => m.CourseDetailsPage), title: 'Course — LearnHub' },
  { path: 'login', loadComponent: () => import('./features/auth-pages').then(m => m.Login), title: 'Log in — LearnHub' },
  { path: 'register', loadComponent: () => import('./features/auth-pages').then(m => m.Register), title: 'Register — LearnHub' },
  { path: 'verify', loadComponent: () => import('./features/certificates').then(m => m.VerifyCertificate), title: 'Verify Certificate — LearnHub' },

  // Student area
  { path: 'my-learning', canActivate: [roleGuard('Student')], loadComponent: () => import('./features/my-learning').then(m => m.MyLearning), title: 'My Learning — LearnHub' },
  { path: 'learn/:courseId', canActivate: [roleGuard('Student')], loadComponent: () => import('./features/player').then(m => m.Player), title: 'Learn — LearnHub' },
  { path: 'my-certificates', canActivate: [roleGuard('Student')], loadComponent: () => import('./features/certificates').then(m => m.MyCertificates), title: 'My Certificates — LearnHub' },

  // Instructor area (Admin may manage courses too)
  { path: 'instructor/courses', canActivate: [roleGuard('Instructor', 'Admin')], loadComponent: () => import('./features/instructor').then(m => m.MyCourses), title: 'My Courses — LearnHub' },
  { path: 'instructor/courses/new', canActivate: [roleGuard('Instructor', 'Admin')], loadComponent: () => import('./features/instructor').then(m => m.CourseForm), title: 'Create Course — LearnHub' },
  { path: 'instructor/courses/:id/edit', canActivate: [roleGuard('Instructor', 'Admin')], loadComponent: () => import('./features/instructor').then(m => m.CourseForm), title: 'Edit Course — LearnHub' },
  { path: 'instructor/courses/:id/curriculum', canActivate: [roleGuard('Instructor', 'Admin')], loadComponent: () => import('./features/instructor').then(m => m.CurriculumManager), title: 'Curriculum — LearnHub' },

  // Admin
  { path: 'admin', canActivate: [roleGuard('Admin')], loadComponent: () => import('./features/admin').then(m => m.Admin), title: 'Admin — LearnHub' },

  { path: '**', loadComponent: () => import('./features/not-found').then(m => m.NotFound), title: 'Not Found — LearnHub' },
];
