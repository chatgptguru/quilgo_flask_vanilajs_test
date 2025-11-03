#!/bin/bash

echo "Starting Property Dashboard..."
echo

# Activate virtual environment
source venv/Scripts/activate

# Start Flask application
echo "Starting Flask server on http://localhost:5000"
echo "Press Ctrl+C to stop the server"
echo
python app.py
