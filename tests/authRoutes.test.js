/**
 * Authentication Routes Integration Tests
 */

const request = require('supertest');
const app = require('../src/app');
const AuthService = require('../src/services/authService');

// Mock AuthService
jest.mock('../src/services/authService');

describe('Authentication Routes', () => {
    describe('POST /api/auth/register', () => {
        it('should register a new user', async () => {
            const mockResponse = {
                user: { id: '123', username: 'testuser' },
                tokens: { access_token: 'accessToken', refresh_token: 'refreshToken', expires_in: 3600 }
            };

            AuthService.register.mockResolvedValue(mockResponse);

            const response = await request(app)
                .post('/api/auth/register')
                .send({
                    username: 'testuser',
                    password: 'Test123456',
                    email: 'test@example.com'
                })
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.data.user.username).toBe('testuser');
            expect(response.body.data.tokens.access_token).toBe('accessToken');
        });

        it('should return error for invalid input', async () => {
            AuthService.register.mockRejectedValue({
                code: 1001,
                message: 'Username and password are required'
            });

            const response = await request(app)
                .post('/api/auth/register')
                .send({})
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.error.code).toBe(1001);
        });
    });

    describe('POST /api/auth/login', () => {
        it('should login with valid credentials', async () => {
            const mockResponse = {
                user: { id: '123', username: 'testuser' },
                tokens: { access_token: 'accessToken', refresh_token: 'refreshToken', expires_in: 3600 }
            };

            AuthService.login.mockResolvedValue(mockResponse);

            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    identifier: 'testuser',
                    password: 'Test123456'
                })
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data.user.username).toBe('testuser');
        });

        it('should return error for invalid credentials', async () => {
            AuthService.login.mockRejectedValue({
                code: 2003,
                message: 'Username or password incorrect'
            });

            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    identifier: 'testuser',
                    password: 'WrongPassword'
                })
                .expect(401);

            expect(response.body.success).toBe(false);
            expect(response.body.error.code).toBe(2003);
        });
    });

    describe('POST /api/auth/login-sms', () => {
        it('should login with SMS code', async () => {
            const mockResponse = {
                user: { id: '123', phone: '13800138000' },
                tokens: { access_token: 'accessToken', refresh_token: 'refreshToken', expires_in: 3600 }
            };

            AuthService.loginWithSMS.mockResolvedValue(mockResponse);

            const response = await request(app)
                .post('/api/auth/login-sms')
                .send({
                    phone: '13800138000',
                    code: '123456'
                })
                .expect(200);

            expect(response.body.success).toBe(true);
        });
    });

    describe('POST /api/auth/biometric-login', () => {
        it('should login with biometric token', async () => {
            const mockResponse = {
                user: { id: '123', username: 'testuser' },
                tokens: { access_token: 'accessToken', refresh_token: 'refreshToken', expires_in: 3600 }
            };

            AuthService.loginWithBiometric.mockResolvedValue(mockResponse);

            const response = await request(app)
                .post('/api/auth/biometric-login')
                .send({
                    refresh_token: 'biometricRefreshToken'
                })
                .expect(200);

            expect(response.body.success).toBe(true);
        });
    });

    describe('POST /api/auth/send-code', () => {
        it('should send verification code', async () => {
            const mockResponse = {
                phone: '13800138000',
                type: 'login',
                message: 'Verification code sent successfully'
            };

            AuthService.sendVerificationCode.mockResolvedValue(mockResponse);

            const response = await request(app)
                .post('/api/auth/send-code')
                .send({
                    phone: '13800138000',
                    type: 'login'
                })
                .expect(200);

            expect(response.body.success).toBe(true);
        });

        it('should enforce rate limiting', async () => {
            // Make multiple requests quickly
            AuthService.sendVerificationCode.mockResolvedValue({});

            for (let i = 0; i < 6; i++) {
                await request(app)
                    .post('/api/auth/send-code')
                    .send({ phone: '13800138000', type: 'login' });
            }

            // 6th request should be rate limited
            const response = await request(app)
                .post('/api/auth/send-code')
                .send({ phone: '13800138000', type: 'login' })
                .expect(429);

            expect(response.body.success).toBe(false);
        });
    });

    describe('POST /api/auth/change-password', () => {
        it('should change password when authenticated', async () => {
            AuthService.changePassword.mockResolvedValue({
                id: '123',
                username: 'testuser'
            });

            const response = await request(app)
                .post('/api/auth/change-password')
                .set('Authorization', 'Bearer validAccessToken')
                .send({
                    old_password: 'OldPass123',
                    new_password: 'NewPass456'
                })
                .expect(200);

            expect(response.body.success).toBe(true);
        });

        it('should return 401 without authentication', async () => {
            const response = await request(app)
                .post('/api/auth/change-password')
                .send({
                    old_password: 'OldPass123',
                    new_password: 'NewPass456'
                })
                .expect(401);

            expect(response.body.success).toBe(false);
        });
    });

    describe('POST /api/auth/forgot-password', () => {
        it('should send password reset email', async () => {
            const mockResponse = {
                message: 'Password reset email sent successfully'
            };

            AuthService.forgotPassword.mockResolvedValue(mockResponse);

            const response = await request(app)
                .post('/api/auth/forgot-password')
                .send({
                    email: 'test@example.com'
                })
                .expect(200);

            expect(response.body.success).toBe(true);
        });
    });

    describe('POST /api/auth/reset-password', () => {
        it('should reset password with valid token', async () => {
            AuthService.resetPassword.mockResolvedValue({
                message: 'Password reset successful'
            });

            const response = await request(app)
                .post('/api/auth/reset-password')
                .send({
                    token: 'validResetToken',
                    password: 'NewPassword123'
                })
                .expect(200);

            expect(response.body.success).toBe(true);
        });
    });

    describe('POST /api/auth/refresh', () => {
        it('should refresh access token', async () => {
            const mockResponse = {
                user: { id: '123', username: 'testuser' },
                tokens: { access_token: 'newAccessToken', refresh_token: 'newRefreshToken', expires_in: 3600 }
            };

            AuthService.refreshToken.mockResolvedValue(mockResponse);

            const response = await request(app)
                .post('/api/auth/refresh')
                .send({
                    refresh_token: 'validRefreshToken'
                })
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data.tokens.access_token).toBe('newAccessToken');
        });
    });

    describe('GET /api/auth/me', () => {
        it('should return current user when authenticated', async () => {
            AuthService.getCurrentUser.mockResolvedValue({
                id: '123',
                username: 'testuser',
                email: 'test@example.com'
            });

            const response = await request(app)
                .get('/api/auth/me')
                .set('Authorization', 'Bearer validAccessToken')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data.user.username).toBe('testuser');
        });

        it('should return 401 without authentication', async () => {
            const response = await request(app)
                .get('/api/auth/me')
                .expect(401);

            expect(response.body.success).toBe(false);
        });
    });

    describe('POST /api/auth/logout', () => {
        it('should logout successfully', async () => {
            AuthService.logout.mockResolvedValue({
                message: 'Logged out successfully'
            });

            const response = await request(app)
                .post('/api/auth/logout')
                .set('Authorization', 'Bearer validAccessToken')
                .expect(200);

            expect(response.body.success).toBe(true);
        });
    });
});
