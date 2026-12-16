
import asyncio
from app.database import client

async def test_connection():
    try:
        result = await client.admin.command("ping")
        print("MongoDB Atlas connection successful!")
        print(result)
    except Exception as e:
        print("MongoDB connection failed!")
        print(e)
    finally:
        client.close()

asyncio.run(test_connection())
