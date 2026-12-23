const formatUserProfile = (user) => {
    return {
        _id: user._id,
        name: user.name,
        email: user.email,
        department: user.department,
        year: user.year,
        role: user.role
    }
}

module.exports = formatUserProfile
