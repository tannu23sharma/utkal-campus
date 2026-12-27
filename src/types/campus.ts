export interface MediaAttachment {
  url: string;
  type: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface PostItem {
  id: number;
  publicId?: string | null;
  title: string;
  content: string;
  category: string;
  visibility: string;
  department?: string | null;
  issuedBy?: string | null;
  issuedAt?: string | null;
  announcementTag?: string | null;
  isPinned?: boolean;
  anonymous?: boolean;
  authorId: number;
  authorUsername?: string | null;
  authorName: string;
  authorAvatarUrl?: string | null;
  lostFoundStatus?: string | null;
  imageUrl?: string | null;
  imageUrls?: string[];
  likeCount: number;
  commentCount: number;
  bookmarkCount?: number;
  likedByCurrentUser: boolean;
  likedByMe?: boolean;
  isAuthor: boolean;
  author?: boolean;
  createdAt: string;
  threadId?: string | null;
  threadPosition?: number | null;
  threadCount?: number;
  meta?: NoticeMeta;
}

export interface NoticeMeta {
  tag: string;
  category: string;
  isPinned: boolean;
  scope: string;
  issuedBy: string | null;
  issuedAt: string | null;
  postedBy: string | null;
}

export interface CommentItem {
  id: number;
  publicId?: string | null;
  content: string;
  authorId: number;
  authorUsername?: string | null;
  authorName: string;
  authorAvatarUrl?: string | null;
  replyToName?: string | null;
  parentCommentId?: number | null;
  isAuthor: boolean;
  likeCount: number;
  likedByCurrentUser: boolean;
  bookmarkCount: number;
  bookmarkedByCurrentUser: boolean;
  replies: CommentItem[];
  media: MediaAttachment[];
  createdAt: string;
}

export interface ResourceItem {
  id: number;
  publicId?: string | null;
  title: string;
  type: string;
  courseId: number;
  courseName: string;
  courseShortName?: string;
  courseSlug?: string;
  semester: number;
  subjectName: string;
  subjectSlug?: string;
  academicYear?: string | null;
  yearSlug?: string;
  fileUrl: string | null;
  previewImageUrl?: string | null;
  pageCount?: number | null;
  originalFileName: string;
  uploadedByName: string;
  uploaderName?: string;
  uploaderAvatarUrl?: string | null;
  department?: string | null;
  likeCount?: number;
  commentCount?: number;
  bookmarkCount?: number;
  isUploader: boolean;
  createdAt: string;
}

export interface UserProfile {
  id: number;
  campusId?: string | null;
  username?: string | null;
  fullName: string;
  bio?: string | null;
  profilePictureUrl?: string | null;
  bannerImageUrl?: string | null;
  departmentId?: number | null;
  department?: string | null;
  courseId?: number | null;
  course?: string | null;
  startingYear?: number | null;
  passingOutYear?: number | null;
  role: string;
  joinedAt: string;
  nameChangedAt?: string | null;
  myPosts: PostItem[];
  myResources: ResourceItem[];
}
