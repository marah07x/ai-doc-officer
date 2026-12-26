import os
import psycopg          

def get_connection():
        return psycopg.connect(
        host ='db',
        dbname = "docofficer",
        user = "app_user",
        password = os.environ["APP_DB_PASSWORD"],
    )