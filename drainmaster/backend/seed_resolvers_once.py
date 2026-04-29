#!/usr/bin/env python3
"""
One-time seeding script for resolver accounts.
Run once: python seed_resolvers_once.py
It will upsert the following resolver accounts into the 'resolvers' collection of the MongoDB URI specified by MONGO_URI env var (defaults to mongodb://localhost:27017/drainmaster).
"""
import os
from datetime import datetime
from pymongo import MongoClient
from werkzeug.security import generate_password_hash

MONGO_URI = os.environ.get('MONGO_URI', 'mongodb+srv://harsha26115467:Harsha5467@cluster0.timja4y.mongodb.net')
DB_NAME = os.environ.get('MONGO_DB', 'drainmaster')

RESOLVERS = [
    {'username': 'drain_worker1', 'password': 'Drain@123', 'role': 'Drainage Maintenance Worker', 'name': 'Drainage Worker 1'},
    {'username': 'plumber1', 'password': 'Plumb@123', 'role': 'Plumber', 'name': 'Plumber 1'},
    {'username': 'municipal_crew1', 'password': 'Crew@123', 'role': 'Municipal Maintenance Crew Member', 'name': 'Municipal Crew 1'},
    {'username': 'jet_operator1', 'password': 'Jet@123', 'role': 'Jetting Machine Operator', 'name': 'Jet Operator 1'},
    {'username': 'field_super1', 'password': 'Field@123', 'role': 'Field Supervisor', 'name': 'Field Supervisor 1'},
    {'username': 'emergency_resp1', 'password': 'Emerg@123', 'role': 'Emergency Response Crew Member', 'name': 'Emergency Response 1'},
]


def main():
    print(f"Connecting to MongoDB: {MONGO_URI} (DB: {DB_NAME})")
    client = MongoClient(MONGO_URI)
    db = client[DB_NAME]

    for r in RESOLVERS:
        filter_q = {'username': r['username']}
        update_doc = {
            '$set': {
                'password_hash': generate_password_hash(r['password']),
                'role': r['role'],
                'name': r['name'],
                'updated_at': datetime.utcnow()
            },
            '$setOnInsert': {
                'resolved_reports': [],
                'created_at': datetime.utcnow()
            }
        }
        res = db.resolvers.update_one(filter_q, update_doc, upsert=True)
        if getattr(res, 'upserted_id', None):
            print(f"Inserted resolver: {r['username']} (id: {res.upserted_id})")
        else:
            print(f"Updated existing resolver: {r['username']}")

    print('Seeding complete')


if __name__ == '__main__':
    main()
