const jwt=require("jsonwebtoken")
const generateToken=require("./generateToken")

const setTokenCookie = (res,userId)=>{
    const token=generateToken(userId)
    const decoded=jwt.decode(token)

    res.cookie("token",token,{
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        expires: new Date(decoded.exp * 1000)
    })
}

module.exports = setTokenCookie