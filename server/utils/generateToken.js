const jwt=require("jsonwebtoken")

const generateToken=(userId)=>{
    const {JWT_SECRET,JWT_EXPIRES_IN} = process.env

    if(!JWT_SECRET || !JWT_EXPIRES_IN) throw new Error("JWT configuration is missing")
    
          return jwt.sign(
        { userId },
        JWT_SECRET,
        {
            expiresIn: JWT_EXPIRES_IN
        }
    )
}
module.exports = generateToken