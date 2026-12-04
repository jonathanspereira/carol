export interface AuthUser {
  userId: string;
  companyId: string;
  email: string;
  name: string;
  roles: string[]; // role slugs
  permissions: string[]; // effective permission keys
}

export interface JwtPayload {
  sub: string; // userId
  companyId: string;
  email: string;
  name: string;
  roles: string[];
  permissions: string[];
  type: 'access';
}
