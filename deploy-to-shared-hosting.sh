#!/bin/bash

# =============================================================================
# AMR DEPLOYMENT SCRIPT - HOSTINGER SHARED HOSTING
# =============================================================================
#
# This script automates the deployment of AMR to shared hosting
# Prerequisites:
#   - All tests passing locally
#   - External database created (Supabase/Neon/AWS RDS)
#   - SSH credentials working
#   - Node.js and npm installed locally
#

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
REPO_DIR="/Users/7artsstudio/AMR"
SSH_HOST="82.25.102.13"
SSH_PORT="65002"
SSH_USER="u311475308"
REMOTE_HOME="/home/u311475308"
REMOTE_APP_DIR="$REMOTE_HOME/apps/amr"
REMOTE_WEB_ROOT="$REMOTE_HOME/public_html"
ARCHIVE_NAME="amr-prod-$(date +%s).tar.gz"

# =============================================================================
# FUNCTIONS
# =============================================================================

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

log_error() {
    echo -e "${RED}[✗]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[!]${NC} $1"
}

# =============================================================================
# PHASE 1: VALIDATION
# =============================================================================

phase_validation() {
    log_info "================================"
    log_info "PHASE 1: VALIDATION"
    log_info "================================"
    
    # Check if in correct directory
    if [ ! -d "$REPO_DIR/backend" ] || [ ! -d "$REPO_DIR/frontend" ]; then
        log_error "Not in AMR repository directory"
        exit 1
    fi
    log_success "Repository structure valid"
    
    # Check if Node/npm available
    if ! command -v node &> /dev/null; then
        log_error "Node.js not installed"
        exit 1
    fi
    log_success "Node.js $(node -v) available"
    
    # Check if npm available
    if ! command -v npm &> /dev/null; then
        log_error "npm not installed"
        exit 1
    fi
    log_success "npm $(npm -v) available"
    
    # Check SSH connectivity
    log_info "Testing SSH connection..."
    if ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" "echo OK" 2>/dev/null; then
        log_success "SSH connection successful"
    else
        log_error "SSH connection failed"
        exit 1
    fi
    
    echo ""
}

# =============================================================================
# PHASE 2: BUILD
# =============================================================================

phase_build() {
    log_info "================================"
    log_info "PHASE 2: BUILD"
    log_info "================================"
    
    # Build backend
    log_info "Building backend..."
    cd "$REPO_DIR/backend"
    npm run build
    if [ -d "dist" ]; then
        log_success "Backend built successfully"
    else
        log_error "Backend build failed"
        exit 1
    fi
    
    # Build frontend
    log_info "Building frontend..."
    cd "$REPO_DIR/frontend"
    npm run build
    if [ -d "dist" ]; then
        log_success "Frontend built successfully"
    else
        log_error "Frontend build failed"
        exit 1
    fi
    
    echo ""
}

# =============================================================================
# PHASE 3: PACKAGE
# =============================================================================

phase_package() {
    log_info "================================"
    log_info "PHASE 3: PACKAGE"
    log_info "================================"
    
    cd "$REPO_DIR"
    
    log_info "Creating production archive..."
    tar --exclude='node_modules' \
        --exclude='dist' \
        --exclude='.git' \
        --exclude='docker-compose.yml' \
        --exclude='.env' \
        --exclude='.env.local' \
        -czf "$ARCHIVE_NAME" \
        backend/dist/ \
        backend/package.json \
        backend/package-lock.json \
        frontend/dist/ \
        frontend/package.json \
        frontend/package-lock.json 2>/dev/null
    
    if [ -f "$ARCHIVE_NAME" ]; then
        ARCHIVE_SIZE=$(du -h "$ARCHIVE_NAME" | cut -f1)
        log_success "Archive created: $ARCHIVE_NAME ($ARCHIVE_SIZE)"
    else
        log_error "Archive creation failed"
        exit 1
    fi
    
    echo ""
}

# =============================================================================
# PHASE 4: UPLOAD
# =============================================================================

phase_upload() {
    log_info "================================"
    log_info "PHASE 4: UPLOAD"
    log_info "================================"
    
    cd "$REPO_DIR"
    
    log_info "Uploading archive to server..."
    scp -P "$SSH_PORT" "$ARCHIVE_NAME" "$SSH_USER@$SSH_HOST:~/" 2>/dev/null
    log_success "Archive uploaded"
    
    # Verify upload
    log_info "Verifying upload..."
    REMOTE_FILE=$(ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" "ls -lh ~/$ARCHIVE_NAME" 2>/dev/null | awk '{print $9}' | xargs basename)
    if [ "$REMOTE_FILE" = "$ARCHIVE_NAME" ]; then
        log_success "Upload verified"
    else
        log_error "Upload verification failed"
        exit 1
    fi
    
    echo ""
}

# =============================================================================
# PHASE 5: EXTRACT & SETUP
# =============================================================================

phase_extract() {
    log_info "================================"
    log_info "PHASE 5: EXTRACT & SETUP"
    log_info "================================"
    
    ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" << 'EOF'
        # Create application directory
        mkdir -p ~/apps/amr
        mkdir -p ~/apps/amr/logs
        mkdir -p ~/apps/amr/backups
        
        # Extract archive
        cd ~/apps/amr
        tar -xzf ~/*.tar.gz
        
        # Verify extraction
        if [ -d "backend/dist" ] && [ -d "frontend/dist" ]; then
            echo "✓ Extraction successful"
        else
            echo "✗ Extraction failed"
            exit 1
        fi
EOF
    
    log_success "Extraction complete"
    
    echo ""
}

# =============================================================================
# PHASE 6: DEPENDENCIES
# =============================================================================

phase_dependencies() {
    log_info "================================"
    log_info "PHASE 6: INSTALL DEPENDENCIES"
    log_info "================================"
    
    log_info "This may take 2-5 minutes..."
    
    ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" << 'EOF'
        cd ~/apps/amr/backend
        npm install --production --silent 2>&1 | grep -v "^$" | tail -5
        
        cd ~/apps/amr/frontend
        npm install --production --silent 2>&1 | grep -v "^$" | tail -5
EOF
    
    log_success "Dependencies installed"
    
    echo ""
}

# =============================================================================
# PHASE 7: CONFIGURATION
# =============================================================================

phase_configuration() {
    log_info "================================"
    log_info "PHASE 7: CONFIGURATION"
    log_info "================================"
    
    # Prompt for configuration values
    read -p "Enter your domain (e.g., example.com): " DOMAIN
    read -p "Enter DATABASE_URL: " DATABASE_URL
    read -p "Generate JWT_SECRET? (y/n) [y]: " GEN_JWT
    
    if [ "$GEN_JWT" != "n" ]; then
        JWT_SECRET=$(openssl rand -base64 32)
    else
        read -s -p "Enter JWT_SECRET: " JWT_SECRET
        echo ""
    fi
    
    # Create and upload .env file
    log_info "Creating production environment file..."
    
    cat > "/tmp/amr-env-$$" << EOF
NODE_ENV=production
PORT=3000
DATABASE_URL=$DATABASE_URL
JWT_SECRET=$JWT_SECRET
API_URL=https://$DOMAIN/api
FRONTEND_URL=https://$DOMAIN
LOG_LEVEL=info
EOF
    
    scp -P "$SSH_PORT" "/tmp/amr-env-$$" "$SSH_USER@$SSH_HOST:~/apps/amr/backend/.env" 2>/dev/null
    rm -f "/tmp/amr-env-$$"
    
    # Secure the file
    ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" "chmod 600 ~/apps/amr/backend/.env"
    
    log_success "Environment file configured"
    
    echo ""
}

# =============================================================================
# PHASE 8: PM2 SETUP
# =============================================================================

phase_pm2_setup() {
    log_info "================================"
    log_info "PHASE 8: PM2 SETUP"
    log_info "================================"
    
    ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" << 'EOF'
        cd ~/apps/amr
        
        # Create ecosystem config
        cat > ecosystem.config.js << 'EOFCONFIG'
module.exports = {
  apps: [
    {
      name: 'amr-api',
      script: './backend/dist/index.js',
      instances: 2,
      exec_mode: 'cluster',
      cwd: '/home/u311475308/apps/amr',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      error_file: '/home/u311475308/apps/amr/logs/error.log',
      out_file: '/home/u311475308/apps/amr/logs/out.log',
      autorestart: true,
      max_memory_restart: '500M',
      merge_logs: true
    }
  ]
};
EOFCONFIG
        
        # Start with PM2
        ~/.nvm/versions/node/v22.21.1/bin/pm2 start ecosystem.config.js
        
        # Configure startup
        ~/.nvm/versions/node/v22.21.1/bin/pm2 startup
        ~/.nvm/versions/node/v22.21.1/bin/pm2 save
        
        # Show status
        ~/.nvm/versions/node/v22.21.1/bin/pm2 list
EOF
    
    log_success "PM2 configured and started"
    
    echo ""
}

# =============================================================================
# PHASE 9: FRONTEND SETUP
# =============================================================================

phase_frontend_setup() {
    log_info "================================"
    log_info "PHASE 9: FRONTEND SETUP"
    log_info "================================"
    
    ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" << 'EOF'
        # Copy frontend files to web root
        cp -r ~/apps/amr/frontend/dist/* ~/public_html/
        
        # Create .htaccess for SPA routing
        cat > ~/public_html/.htaccess << 'EOFHTACCESS'
<IfModule mod_rewrite.c>
  RewriteEngine On
  
  # Force HTTPS
  RewriteCond %{HTTPS} off
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
  
  # Proxy API requests
  RewriteCond %{REQUEST_URI} ^/api
  RewriteRule ^/api(.*)$ http://127.0.0.1:3000/api$1 [P,L]
  
  # SPA routing
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]
  RewriteRule ^ index.html [QSA,L]
</IfModule>

# Gzip compression
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/plain text/xml text/css text/javascript application/javascript
</IfModule>

# Cache headers
<FilesMatch "\.(jpg|jpeg|png|gif|ico|css|js|svg|woff|woff2)$">
  Header set Cache-Control "max-age=31536000, public"
</FilesMatch>

<FilesMatch "\.html$">
  Header set Cache-Control "max-age=3600, must-revalidate"
</FilesMatch>
EOFHTACCESS
        
        # Verify
        if [ -f ~/public_html/index.html ]; then
            echo "✓ Frontend deployed"
        else
            echo "✗ Frontend deployment failed"
            exit 1
        fi
EOF
    
    log_success "Frontend deployed to web root"
    
    echo ""
}

# =============================================================================
# PHASE 10: VERIFICATION
# =============================================================================

phase_verification() {
    log_info "================================"
    log_info "PHASE 10: VERIFICATION"
    log_info "================================"
    
    log_info "Verifying PM2 status..."
    ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" "~/.nvm/versions/node/v22.21.1/bin/pm2 list" 2>/dev/null
    
    log_info "Testing backend health endpoint..."
    sleep 2
    
    if ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" "curl -s http://localhost:3000/health" 2>/dev/null | grep -q "ok"; then
        log_success "Backend is responding"
    else
        log_warning "Backend may still be starting (this is normal)"
    fi
    
    log_success "Server setup complete!"
    
    echo ""
}

# =============================================================================
# CLEANUP
# =============================================================================

cleanup() {
    log_info "Cleaning up local files..."
    if [ -f "$REPO_DIR/$ARCHIVE_NAME" ]; then
        rm -f "$REPO_DIR/$ARCHIVE_NAME"
        log_success "Archive cleaned up"
    fi
}

# =============================================================================
# MAIN EXECUTION
# =============================================================================

main() {
    echo ""
    echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║  AMR DEPLOYMENT TO HOSTINGER SHARED HOSTING                 ║${NC}"
    echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
    echo ""
    
    phase_validation
    phase_build
    phase_package
    phase_upload
    phase_extract
    phase_dependencies
    phase_configuration
    phase_pm2_setup
    phase_frontend_setup
    phase_verification
    cleanup
    
    echo -e "${GREEN}╔════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║  ✓ DEPLOYMENT COMPLETE!                                   ║${NC}"
    echo -e "${GREEN}╚════════════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo "Next steps:"
    echo "1. Update your domain DNS to point to server IP: $SSH_HOST"
    echo "2. Configure Apache reverse proxy via hPanel (if not auto-configured)"
    echo "3. Visit https://your-domain.com to verify frontend"
    echo "4. Login with test credentials to verify API connectivity"
    echo ""
    echo "SSH for monitoring:"
    echo "  ssh -p $SSH_PORT $SSH_USER@$SSH_HOST"
    echo ""
    echo "View logs:"
    echo "  ~/.nvm/versions/node/v22.21.1/bin/pm2 logs"
    echo ""
    echo "Restart application:"
    echo "  ~/.nvm/versions/node/v22.21.1/bin/pm2 restart all"
    echo ""
}

# Run main function
main "$@"
