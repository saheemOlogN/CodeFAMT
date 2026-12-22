const express = require("express")
const app = express()
const dotenv=require("dotenv")

dotenv.config({})

app.use(express.json())
app.use(cookieParser())



app.listen(process.env.PORT || 3000,()=>{
    console.log("server is listening")
})