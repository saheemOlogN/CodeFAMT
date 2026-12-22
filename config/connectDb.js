const mongoogse=require("mongoose")
const dotenv=require("dotenv")

const connectDb = async()=>{
    try{
        const res = await mongoogse.connect(process.env.MONGO_URI)

        if(!res) console.log("database failed to connect")

    } catch(e){
        console.log(e)
    }
}