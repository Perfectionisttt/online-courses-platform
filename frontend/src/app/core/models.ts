/**
 * TypeScript mirrors of the API DTOs (camelCase JSON from ASP.NET Core).
 * Keep these in sync with the backend contract — components rely on them
 * for compile-time safety instead of using `any`.
 */
export type UserRole = 'Admin' | 'Instructor' | 'Student';
export type CourseLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type CourseStatus = 'Draft' | 'Published';
export type CourseSort = 'newest' | 'price' | 'rating';

export const COURSE_LEVELS: CourseLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

export interface AuthResponse {
  userId: string; email: string; fullName: string; role: UserRole; token: string;
}

export interface Category {
  id: string; name: string; description: string | null; coursesCount: number;
}
export interface CategoryPayload { name: string; description: string | null; }

/** Summary shape used in lists/grids (GET /courses, GET /courses/my). */
export interface CourseCard {
  id: string; title: string; description: string; price: number;
  level: CourseLevel; thumbnailUrl: string | null; status: CourseStatus;
  categoryId: string; categoryName: string;
  instructorId: string; instructorName: string;
  lessonsCount: number; totalDurationMinutes: number;
  enrollmentsCount: number; averageRating: number; reviewsCount: number;
  createdAtUtc: string;
}

export interface Lesson {
  id: string; title: string; videoUrl: string | null;
  durationMinutes: number; order: number; isPreview: boolean;
}
export interface Section {
  id: string; title: string; order: number; lessons: Lesson[];
}
/** Full course (GET /courses/{id}) = card + curriculum. */
export interface CourseDetails extends CourseCard { sections: Section[]; }

export interface CoursePayload {
  title: string; description: string; price: number; level: CourseLevel;
  thumbnailUrl: string | null; categoryId: string;
}
export interface SectionPayload { title: string; order: number; }
export interface LessonPayload {
  title: string; videoUrl: string; durationMinutes: number;
  order: number; isPreview: boolean;
}

export interface Enrollment {
  id: string; courseId: string; courseTitle: string;
  thumbnailUrl: string | null; enrolledAtUtc: string;
  progressPercent: number; completedLessons: number; totalLessons: number;
}
export interface EnrollmentDetails extends Enrollment { completedLessonIds: string[]; }

export interface LessonProgressResult {
  progressPercent: number; completedLessons: number; totalLessons: number;
  certificateCode: string | null;
}

export interface Review {
  id: string; studentName: string; rating: number;
  comment: string | null; createdAtUtc: string;
}

export interface Certificate {
  id: string; courseId: string; courseTitle: string; code: string;
  issuedAtUtc: string; studentName: string;
}
export interface CertificateVerification {
  code: string; studentName: string; courseTitle: string;
  issuedAtUtc: string; valid: boolean;
}

export interface AdminStats {
  totalUsers: number; totalStudents: number; totalInstructors: number;
  totalCourses: number; publishedCourses: number;
  totalEnrollments: number; totalRevenue: number;
}

export interface PagedResult<T> {
  items: T[]; pageNumber: number; pageSize: number;
  totalCount: number; totalPages: number;
}

/** RFC 7807 ProblemDetails returned by the API on errors. */
export interface ProblemDetails {
  status?: number; title?: string; detail?: string;
  errors?: Record<string, string[]>;
}

/** 95 -> "1h 35m", 45 -> "45m", 0 -> "0m". */
export function formatDuration(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes < 0) return '0m';
  const h = Math.floor(totalMinutes / 60);
  const m = Math.round(totalMinutes % 60);
  return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

/** 0 -> "Free", otherwise "$49" / "$49.50". */
export function priceLabel(price: number): string {
  if (!price || price <= 0) return 'Free';
  return Number.isInteger(price) ? `$${price}` : `$${price.toFixed(2)}`;
}
