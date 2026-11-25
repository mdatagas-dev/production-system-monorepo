import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Header } from '../Header';
import { Sidebar } from '../Sidebar';
import { MainLayout } from '../MainLayout';

// Mock next/navigation
jest.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({
    push: jest.fn(),
  }),
}));

// Mock fetch for logout
global.fetch = jest.fn();

describe('Layout Components', () => {
  const mockUser = {
    username: 'testuser',
    depart: 'ENG',
    roleuser: 'admin',
  };

  describe('Header', () => {
    it('renders user information', () => {
      render(
        <Header
          user={mockUser}
          onMenuToggle={jest.fn()}
          isMobileSidebarOpen={false}
        />
      );
      expect(screen.getByText('testuser')).toBeInTheDocument();
      expect(screen.getByText('ENG')).toBeInTheDocument();
    });

    it('displays menu toggle button on mobile', () => {
      render(
        <Header
          user={mockUser}
          onMenuToggle={jest.fn()}
          isMobileSidebarOpen={false}
        />
      );
      const toggleButton = screen.getByLabelText(/buka menu/i);
      expect(toggleButton).toBeInTheDocument();
    });

    it('shows user avatar with first letter', () => {
      render(
        <Header
          user={mockUser}
          onMenuToggle={jest.fn()}
          isMobileSidebarOpen={false}
        />
      );
      expect(screen.getByText('T')).toBeInTheDocument();
    });
  });

  describe('Sidebar', () => {
    it('renders navigation menu items based on user role and department', () => {
      render(
        <Sidebar
          user={mockUser}
          isOpen={true}
          onClose={jest.fn()}
        />
      );
      // Dashboard should be visible for all departments
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      // Bomlist should be visible for ENG department
      expect(screen.getByText('Bomlist')).toBeInTheDocument();
    });

    it('renders logout button', () => {
      render(
        <Sidebar
          user={mockUser}
          isOpen={true}
          onClose={jest.fn()}
        />
      );
      expect(screen.getByText('Logout')).toBeInTheDocument();
    });

    it('displays user info in footer', () => {
      render(
        <Sidebar
          user={mockUser}
          isOpen={true}
          onClose={jest.fn()}
        />
      );
      expect(screen.getByText('testuser')).toBeInTheDocument();
      expect(screen.getByText('ENG')).toBeInTheDocument();
    });

    it('calls onClose when close button is clicked on mobile', async () => {
      const mockOnClose = jest.fn();
      const user = userEvent.setup();
      render(
        <Sidebar
          user={mockUser}
          isOpen={true}
          onClose={mockOnClose}
        />
      );
      const closeButton = screen.getByLabelText(/close sidebar/i);
      await user.click(closeButton);
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  describe('MainLayout', () => {
    it('renders header and sidebar', () => {
      render(
        <MainLayout user={mockUser}>
          <div>Test Content</div>
        </MainLayout>
      );
      expect(screen.getByText('GAS Production')).toBeInTheDocument();
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Test Content')).toBeInTheDocument();
    });

    it('toggles sidebar on mobile menu click', async () => {
      const user = userEvent.setup();
      render(
        <MainLayout user={mockUser}>
          <div>Test Content</div>
        </MainLayout>
      );
      const toggleButton = screen.getByLabelText(/buka menu/i);
      await user.click(toggleButton);
      // Sidebar should open
      expect(screen.getByLabelText(/close sidebar/i)).toBeInTheDocument();
    });
  });
});
