# Robo People 🤖

Graduation project: a tracked robot that recognizes its owner's face and obeys hand gestures.

This repo is the **phone app** (PWA on GitHub Pages) for managing who the robot knows.

- Register a person: name + selfie + role (👑 Owner / 🙂 Friend)
- Change role / delete (face data is removed)
- Remote control buttons
- Live log of what the robot saw and did

Data lives in Firebase (Auth + Firestore). **No face photos or secret keys are stored in this repo.**
The PC side (`robo_brain.py`) reads the people list, learns faces, reads hand gestures with MediaPipe,
and sends commands to the Arduino over USB.
