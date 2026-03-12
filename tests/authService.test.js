/**
 * Authentication Service Tests
 */

const AuthService = require('../src/services/authService');
const UserModel = require('../src/models/user');
const RefreshTokenModel = require('../src/models/refreshToken');
const VerificationCodeModel = require('../src/models/verificationCode');
const PasswordResetTokenModel = require('../src/models/passwordResetToken');

// Mock dependencies
jest.mock('../src/models/user');
jest.mock('../src/models/refreshToken');
jest.mock('../src/models/verificationCode');
jest.mock('../src/models/passwordResetToken');

describe('AuthService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('register', () => {
        it('should register a new user successfully', async () => {
            const userData = {
                username: 'testuser',
                password: 'Test123456',
                email: 'test@example.com',
                phone: '13800138000'
            };

            const mockUser = {
                id: '123',
                username: 'testuser',
                email: 'test@example.com',
                phone: '13800138000',
                password_hash: 'hashedpassword'
            };

            UserModel.findByUsername.mockReturnValue(null);
            UserModel.findByEmail.mockReturnValue(null);
            UserModel.findByPhone.mockReturnValue(null);
            UserModel.create.mockReturnValue(mockUser);

            const result = await AuthService.register(userData);

            expect(UserModel.findByUsername).toHaveBeenCalledWith('testuser');
            expect(UserModel.create).toHaveBeenCalled();
            expect(result.user).toBeDefined();
            expect(result.tokens).toBeDefined();
        });

        it('should throw error if username already exists', async () => {
            const userData = {
                username: 'existinguser',
                password: 'Test123456'
            };

            UserModel.findByUsername.mockReturnValue({ id: '123' });

            await expect(AuthService.register(userData)).rejects.toMatchObject({
                code: 1002,
                message: expect.stringContaining('Username already exists')
            });
        });

        it('should throw error if email already exists', async () => {
            const userData = {
                username: 'testuser',
                password: 'Test123456',
                email: 'existing@example.com'
            };

            UserModel.findByUsername.mockReturnValue(null);
            UserModel.findByEmail.mockReturnValue({ id: '123' });

            await expect(AuthService.register(userData)).rejects.toMatchObject({
                code: 1002
            });
        });
    });

    describe('login', () => {
        it('should login successfully with correct credentials', async () => {
            const credentials = {
                identifier: 'testuser',
                password: 'Test123456',
                rememberMe: true
            };

            const mockUser = {
                id: '123',
                username: 'testuser',
                password_hash: 'hashedpassword'
            };

            UserModel.findByUsernameOrEmail.mockReturnValue(mockUser);
            jest.spyOn(require('bcrypt'), 'compare').mockResolvedValue(true);
            UserModel.updateLastLogin.mockImplementation(() => {});

            const result = await AuthService.login(credentials);

            expect(result.user).toBeDefined();
            expect(result.tokens).toBeDefined();
        });

        it('should throw error with incorrect password', async () => {
            const credentials = {
                identifier: 'testuser',
                password: 'WrongPassword'
            };

            const mockUser = {
                id: '123',
                username: 'testuser',
                password_hash: 'hashedpassword'
            };

            UserModel.findByUsernameOrEmail.mockReturnValue(mockUser);
            jest.spyOn(require('bcrypt'), 'compare').mockResolvedValue(false);

            await expect(AuthService.login(credentials)).rejects.toMatchObject({
                code: 2003
            });
        });

        it('should throw error if user not found', async () => {
            const credentials = {
                identifier: 'nonexistent',
                password: 'Test123456'
            };

            UserModel.findByUsernameOrEmail.mockReturnValue(null);

            await expect(AuthService.login(credentials)).rejects.toMatchObject({
                code: 2003
            });
        });
    });

    describe('loginWithSMS', () => {
        it('should login successfully with valid verification code', async () => {
            const credentials = {
                phone: '13800138000',
                code: '123456'
            };

            const mockUser = { id: '123' };
            const mockCode = { id: 'code123', phone: '13800138000', code: '123456', used: false, expires_at: new Date(Date.now() + 600000) };

            UserModel.findByPhone.mockReturnValue(mockUser);
            VerificationCodeModel.findByPhoneAndCode.mockReturnValue(mockCode);
            VerificationCodeModel.isValid.mockReturnValue({ valid: true });
            UserModel.updateLastLogin.mockImplementation(() => {});

            const result = await AuthService.loginWithSMS(credentials);

            expect(VerificationCodeModel.markAsUsed).toHaveBeenCalledWith('code123');
            expect(result.user).toBeDefined();
        });

        it('should throw error with invalid verification code', async () => {
            const credentials = {
                phone: '13800138000',
                code: '000000'
            };

            const mockUser = { id: '123' };
            VerificationCodeModel.findByPhoneAndCode.mockReturnValue(null);

            await expect(AuthService.loginWithSMS(credentials)).rejects.toMatchObject({
                code: 1003
            });
        });
    });

    describe('changePassword', () => {
        it('should change password successfully', async () => {
            const userId = '123';
            const passwordData = {
                old_password: 'OldPass123',
                new_password: 'NewPass456'
            };

            const mockUser = {
                id: '123',
                password_hash: 'hashedoldpassword'
            };

            UserModel.findById.mockReturnValue(mockUser);
            jest.spyOn(require('bcrypt'), 'compare').mockResolvedValue(true);
            UserModel.update.mockReturnValue(mockUser);
            RefreshTokenModel.revokeAllByUserId.mockReturnValue(1);

            const result = await AuthService.changePassword(userId, passwordData);

            expect(UserModel.update).toHaveBeenCalled();
        });

        it('should throw error if old password is incorrect', async () => {
            const userId = '123';
            const passwordData = {
                old_password: 'WrongPass',
                new_password: 'NewPass456'
            };

            const mockUser = {
                id: '123',
                password_hash: 'hashedoldpassword'
            };

            UserModel.findById.mockReturnValue(mockUser);
            jest.spyOn(require('bcrypt'), 'compare').mockResolvedValue(false);

            await expect(AuthService.changePassword(userId, passwordData)).rejects.toMatchObject({
                code: 2003
            });
        });
    });

    describe('forgotPassword', () => {
        it('should send reset email for existing user', async () => {
            const data = { email: 'test@example.com' };
            const mockUser = { id: '123', email: 'test@example.com' };

            UserModel.findByEmail.mockReturnValue(mockUser);
            PasswordResetTokenModel.create.mockReturnValue({ token: 'reset123' });

            const result = await AuthService.forgotPassword(data);

            expect(PasswordResetTokenModel.create).toHaveBeenCalled();
            expect(result.message).toBeDefined();
        });

        it('should not reveal if user does not exist', async () => {
            const data = { email: 'nonexistent@example.com' };

            UserModel.findByEmail.mockReturnValue(null);

            const result = await AuthService.forgotPassword(data);

            expect(result.message).toContain('If an account exists');
            expect(PasswordResetTokenModel.create).not.toHaveBeenCalled();
        });
    });

    describe('resetPassword', () => {
        it('should reset password with valid token', async () => {
            const data = {
                token: 'validresettoken',
                password: 'NewPassword123'
            };

            const mockToken = { token: 'validresettoken', user_id: '123', used: false, expires_at: new Date(Date.now() + 600000) };
            const mockUser = { id: '123', username: 'testuser' };

            PasswordResetTokenModel.findByToken.mockReturnValue(mockToken);
            PasswordResetTokenModel.isValid.mockReturnValue({ valid: true });
            UserModel.findById.mockReturnValue(mockUser);
            UserModel.update.mockReturnValue(mockUser);
            RefreshTokenModel.revokeAllByUserId.mockReturnValue(1);

            const result = await AuthService.resetPassword(data);

            expect(PasswordResetTokenModel.markAsUsed).toHaveBeenCalledWith('validresettoken');
            expect(result.message).toContain('Password reset successful');
        });
    });

    describe('refreshToken', () => {
        it('should refresh tokens successfully', async () => {
            const refreshToken = 'validrefreshtoken';

            const mockToken = { token: 'validrefreshtoken', user_id: '123', is_revoked: false, expires_at: new Date(Date.now() + 600000) };
            const mockUser = { id: '123', username: 'testuser' };

            RefreshTokenModel.findByToken.mockReturnValue(mockToken);
            RefreshTokenModel.isValid.mockReturnValue(true);
            UserModel.findById.mockReturnValue(mockUser);
            RefreshTokenModel.revoke.mockReturnValue(true);

            const result = await AuthService.refreshToken(refreshToken);

            expect(result.user).toBeDefined();
            expect(result.tokens).toBeDefined();
        });

        it('should throw error with invalid refresh token', async () => {
            const refreshToken = 'invalidtoken';

            RefreshTokenModel.findByToken.mockReturnValue(null);

            await expect(AuthService.refreshToken(refreshToken)).rejects.toMatchObject({
                code: 2004
            });
        });
    });

    describe('logout', () => {
        it('should logout successfully', async () => {
            const userId = '123';
            const refreshToken = 'validtoken';

            RefreshTokenModel.revoke.mockReturnValue(true);

            const result = await AuthService.logout(userId, refreshToken);

            expect(RefreshTokenModel.revoke).toHaveBeenCalledWith(refreshToken);
            expect(result.message).toContain('Logged out successfully');
        });

        it('should logout all sessions if no specific token provided', async () => {
            const userId = '123';

            RefreshTokenModel.revokeAllByUserId.mockReturnValue(2);

            const result = await AuthService.logout(userId);

            expect(RefreshTokenModel.revokeAllByUserId).toHaveBeenCalledWith(userId);
        });
    });

    describe('getCurrentUser', () => {
        it('should return user data', async () => {
            const userId = '123';
            const mockUser = { id: '123', username: 'testuser', email: 'test@example.com' };

            UserModel.findById.mockReturnValue(mockUser);
            UserModel.toPublic.mockReturnValue(mockUser);

            const result = await AuthService.getCurrentUser(userId);

            expect(result).toBeDefined();
            expect(result.username).toBe('testuser');
        });

        it('should throw error if user not found', async () => {
            const userId = '999';

            UserModel.findById.mockReturnValue(null);

            await expect(AuthService.getCurrentUser(userId)).rejects.toMatchObject({
                code: 4001
            });
        });
    });
});
