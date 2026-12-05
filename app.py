"""Optional local Flask host. dist/ also works on any static web host."""
from pathlib import Path
import os
from flask import Flask, send_from_directory

DIST = Path(__file__).resolve().parent / 'dist'
app = Flask(__name__, static_folder=None)

@app.get('/')
def index():
    return send_from_directory(DIST, 'index.html')

@app.get('/<path:name>')
def asset(name):
    return send_from_directory(DIST, name, conditional=True)

@app.after_request
def headers(response):
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Referrer-Policy'] = 'same-origin'
    return response

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=int(os.environ.get('PORT', '5050')), debug=False)
