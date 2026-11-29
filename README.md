# KiranaMitra – AI Voice-First Smart Shop Assistant

## Overview

KiranaMitra is an AI-powered, voice-first shop management assistant designed for Indian kirana store owners. It simplifies billing, inventory management, damaged stock tracking, expiry monitoring and financial reporting through voice commands.

## Problem Statement

Small shopkeepers often depend on manual bookkeeping, which consumes time and can lead to billing errors, inventory mismatches and product wastage. KiranaMitra aims to reduce manual work through a simple voice-enabled digital platform.

## Key Features

- AI-powered voice assistant
- Hybrid speech recognition using Browser Speech Recognition and Faster Whisper
- Voice-based billing
- Inventory and low-stock management
- Damaged product tracking
- 15-day expiry alerts
- Customer and Udhaar management
- Estimated profit and loss reports
- Editable voice transcripts and command confirmation
- Responsive dashboard

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite, CSS |
| Backend | Node.js, Express.js |
| Voice AI | Python, Faster Whisper, FastAPI |
| Data storage | JSON database |
| Containerization | Docker, Docker Compose |
| Frontend deployment | Vercel |
| Backend deployment | Render |
| Version control | GitHub |

## System Architecture

Shopkeeper → Voice Input → Speech Recognition → Transcript Confirmation → Backend API → Database → Dashboard and Voice Feedback

## Installation Using Docker

### Prerequisites

- Docker Desktop
- Docker Compose
- Internet connection for the initial build and AI model download

### Run the Application

Clone the repository:

```bash
git clone https://github.com/jaswanthi243/-kiranamitra.git
cd ./-kiranamitra
```

Build and start all services:

```bash
docker compose up --build
```

Wait until all three services have started.

### Access the Application

- Frontend: http://localhost:5173
- Backend: http://localhost:5000/api/products
- Voice Service: http://localhost:8000
- Voice API Documentation: http://localhost:8000/docs

### Stop the Application

```bash
docker compose down
```

## Sample Voice Commands

| Voice command | Action |
|---|---|
| Show stock | Displays stock information |
| Show sales | Displays recorded sales |
| 2 Tata Salt sold | Creates a bill and updates stock |
| 2 Amul Milk damaged | Records damaged stock |
| Show profit | Displays estimated profit |

Users can review and correct recognized text before confirming a command.

## Live Deployment

- Website: https://kiranamitra-sigma.vercel.app/
- Backend: https://kiranamitra-backend.onrender.com/
- Voice Service: https://kiranamitra-voice1.onrender.com/
- GitHub: https://github.com/jaswanthi243/-kiranamitra

## Expected Impact

- Reduced manual bookkeeping
- Faster billing operations
- Improved inventory visibility
- Reduced product wastage
- Easier digital adoption for small shopkeepers

## Current Limitations

- Command processing primarily supports English.
- Full Telugu and Hindi command processing is planned.
- Speech recognition accuracy depends on audio quality and background noise.
- Free cloud hosting may introduce startup and transcription delays.
- The cloud JSON database is intended for prototype demonstration, not permanent production storage.

## Future Enhancements

- Full multilingual command processing
- Improved recognition in noisy shop environments
- Multiple customer billing
- Intelligent stock replenishment recommendations
- Persistent production database
- Advanced business analytics

## Team Members

- J. Jaswanthi – Team Leader
- D. Pavani
- P. Varshitha

## Project Vision

Empowering every kirana shopkeeper to manage their business through the simplicity of voice and the intelligence of AI.