import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AdminStats, Category, CategoryPayload, Certificate, CertificateVerification,
  CourseCard, CourseDetails, CoursePayload, CourseSort, Enrollment,
  EnrollmentDetails, Lesson, LessonPayload, LessonProgressResult, PagedResult,
  Review, Section, SectionPayload,
} from './models';

export interface CourseQuery {
  search?: string; categoryId?: string; level?: string;
  sortBy?: CourseSort; pageNumber?: number; pageSize?: number;
}

/**
 * One typed method per API endpoint — components never build URLs themselves.
 * (Auth login/register live in AuthService because they also save the session.)
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly base = environment.apiUrl;
  constructor(private http: HttpClient) {}

  // ---- Categories -------------------------------------------------------
  getCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.base}/categories`);
  }
  createCategory(payload: CategoryPayload): Observable<Category> {
    return this.http.post<Category>(`${this.base}/categories`, payload);
  }
  updateCategory(id: string, payload: CategoryPayload): Observable<Category> {
    return this.http.put<Category>(`${this.base}/categories/${id}`, payload);
  }
  deleteCategory(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/categories/${id}`);
  }

  // ---- Courses ----------------------------------------------------------
  getCourses(query: CourseQuery = {}): Observable<PagedResult<CourseCard>> {
    let params = new HttpParams()
      .set('sortBy', query.sortBy ?? 'newest')
      .set('pageNumber', String(query.pageNumber ?? 1))
      .set('pageSize', String(query.pageSize ?? 9));
    if (query.search?.trim()) params = params.set('search', query.search.trim());
    if (query.categoryId) params = params.set('categoryId', query.categoryId);
    if (query.level) params = params.set('level', query.level);
    return this.http.get<PagedResult<CourseCard>>(`${this.base}/courses`, { params });
  }
  getCourse(id: string): Observable<CourseDetails> {
    return this.http.get<CourseDetails>(`${this.base}/courses/${id}`);
  }
  /** Instructor: own courses. Admin: all courses (enforced by the API). */
  getMyCourses(): Observable<CourseCard[]> {
    return this.http.get<CourseCard[]>(`${this.base}/courses/my`);
  }
  createCourse(payload: CoursePayload): Observable<CourseCard> {
    return this.http.post<CourseCard>(`${this.base}/courses`, payload);
  }
  updateCourse(id: string, payload: CoursePayload): Observable<CourseCard> {
    return this.http.put<CourseCard>(`${this.base}/courses/${id}`, payload);
  }
  deleteCourse(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/courses/${id}`);
  }
  publishCourse(id: string): Observable<CourseCard> {
    return this.http.post<CourseCard>(`${this.base}/courses/${id}/publish`, {});
  }
  unpublishCourse(id: string): Observable<CourseCard> {
    return this.http.post<CourseCard>(`${this.base}/courses/${id}/unpublish`, {});
  }

  // ---- Curriculum (sections & lessons) ----------------------------------
  createSection(courseId: string, payload: SectionPayload): Observable<Section> {
    return this.http.post<Section>(`${this.base}/courses/${courseId}/sections`, payload);
  }
  updateSection(courseId: string, sectionId: string, payload: SectionPayload): Observable<Section> {
    return this.http.put<Section>(`${this.base}/courses/${courseId}/sections/${sectionId}`, payload);
  }
  deleteSection(courseId: string, sectionId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/courses/${courseId}/sections/${sectionId}`);
  }
  createLesson(courseId: string, sectionId: string, payload: LessonPayload): Observable<Lesson> {
    return this.http.post<Lesson>(
      `${this.base}/courses/${courseId}/sections/${sectionId}/lessons`, payload);
  }
  updateLesson(courseId: string, sectionId: string, lessonId: string, payload: LessonPayload): Observable<Lesson> {
    return this.http.put<Lesson>(
      `${this.base}/courses/${courseId}/sections/${sectionId}/lessons/${lessonId}`, payload);
  }
  deleteLesson(courseId: string, sectionId: string, lessonId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.base}/courses/${courseId}/sections/${sectionId}/lessons/${lessonId}`);
  }

  // ---- Enrollments & progress -------------------------------------------
  enroll(courseId: string): Observable<Enrollment> {
    return this.http.post<Enrollment>(`${this.base}/enrollments/${courseId}`, {});
  }
  getMyEnrollments(): Observable<Enrollment[]> {
    return this.http.get<Enrollment[]>(`${this.base}/enrollments/my`);
  }
  /** 404 when not enrolled — callers treat that as "not enrolled", not an error toast. */
  getMyEnrollment(courseId: string): Observable<EnrollmentDetails> {
    return this.http.get<EnrollmentDetails>(`${this.base}/enrollments/my/${courseId}`);
  }
  completeLesson(courseId: string, lessonId: string): Observable<LessonProgressResult> {
    return this.http.post<LessonProgressResult>(
      `${this.base}/enrollments/my/${courseId}/lessons/${lessonId}/complete`, {});
  }
  incompleteLesson(courseId: string, lessonId: string): Observable<LessonProgressResult> {
    return this.http.post<LessonProgressResult>(
      `${this.base}/enrollments/my/${courseId}/lessons/${lessonId}/incomplete`, {});
  }

  // ---- Reviews ------------------------------------------------------------
  getReviews(courseId: string): Observable<Review[]> {
    return this.http.get<Review[]>(`${this.base}/courses/${courseId}/reviews`);
  }
  createReview(courseId: string, rating: number, comment: string): Observable<Review> {
    return this.http.post<Review>(`${this.base}/courses/${courseId}/reviews`, { rating, comment });
  }

  // ---- Certificates -------------------------------------------------------
  getMyCertificates(): Observable<Certificate[]> {
    return this.http.get<Certificate[]>(`${this.base}/certificates/my`);
  }
  verifyCertificate(code: string): Observable<CertificateVerification> {
    return this.http.get<CertificateVerification>(
      `${this.base}/certificates/verify/${encodeURIComponent(code.trim())}`);
  }

  // ---- Admin --------------------------------------------------------------
  getAdminStats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${this.base}/admin/stats`);
  }
}
